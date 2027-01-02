// Run from the ZP root. Only aggregate, reviewed baselines belong in Git.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {getEncoding} from 'js-tiktoken'

const root=mkdtempSync(join(tmpdir(),'zp-place-trials-'))
console.log('Local reports',root)
const save=(name,value)=>writeFileSync(join(root,name+'.json'),JSON.stringify(value,null,2)+'\n')
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const districts={baburka:[99009369,200241867,6398007,99256205],kosmos:[195056679,195056699,195056875,195056737]}
const enc=getEncoding('o200k_base')
function inspect(label,ways){
  const dir=join(root,label)
  let args=[String(ways[0])]
  if(ways.length>1){
    save(label,ways)
    args=['--list',dir+'.json']
  }
  const start=performance.now()
  const stdout=execFileSync(process.execPath,['qa/city.mjs','inspect',...args,'--out',dir],{encoding:'utf8'})
  const elapsed=(performance.now()-start)/1000
  const raw=readFileSync(join(dir,'inspect.json'),'utf8')
  const report=JSON.parse(raw),items=report.items??[report]
  const poses=JSON.parse(readFileSync(join(dir,'poses.json'),'utf8'))
  assert.deepEqual(items.map(i=>i.way),ways)
  console.log(label,elapsed.toFixed(2)+'s',poses.length,'poses')
  return {items,poses,elapsed,summaryTokens:enc.encode(stdout).length,fullJSON:enc.encode(raw).length}
}

const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0)
function compare(singles,batch){
  assert.deepEqual(batch.items,singles.flatMap(r=>r.items),'Inspection data changed')
  assert.deepEqual(batch.poses,singles.flatMap(r=>r.poses),'Camera poses changed')
  const individual=sum(singles,'elapsed')
  return {individual,batch:batch.elapsed,savedPct:100*(1-batch.elapsed/individual),
    identical:true,poses:batch.poses.length,ways:batch.items.map(i=>i.way)}
}
const singles=[],perDistrict=[]
for(const [name,ways] of Object.entries(districts)){
  const rows=[]
  let batch
  for(const [i,id] of ways.entries()){
    if(i===2)batch=inspect(name,ways)
    rows.push(inspect(String(id),[id]))
  }
  perDistrict.push(compare(rows,batch))
  singles.push(...rows)
}
const mixed=inspect('combined',Object.values(districts).flat())
save('batch',{revision,perDistrict,combined:compare(singles,mixed)})
const slim=mixed.items.map(({way,addresses,levels,wall,observations,views,code,tests,notes})=>
  ({way,addresses,levels,wall,observations,views:views.map(v=>v.id),code,tests,notes}))
save('tokens',{summaryTokens:[sum(singles,'summaryTokens'),mixed.summaryTokens],
  fullJSON:[sum(singles,'fullJSON'),mixed.fullJSON],minifiedIdentical:enc.encode(JSON.stringify(mixed.items)).length,
  shortlistWithFacts:enc.encode(JSON.stringify(slim)).length,observations:slim.flatMap(i=>i.observations).length})
for(const trial of ['geo','family','tiles'])
  execFileSync(process.execPath,[join(import.meta.dirname,trial+'.mjs'),root],{stdio:'inherit'})
console.log('Completed',revision,root)
