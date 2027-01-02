// Local handoff for one contiguous street. Raw photos and full inspection stay on disk.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,realpathSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {prepareSurvey,validateSurvey} from './placeSurvey.mjs'
import {compactCard} from './placePipeline.mjs'

const read=file=>JSON.parse(readFileSync(file,'utf8'))
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex')

export function streetViews(ways,poses,custom=false){
  const selected=[]
  for(const way of ways){
    const views=poses.filter(p=>p.id.startsWith('h'+way+'-'))
    assert(views.length>=2,'Need two angles for '+way+' in --poses (h'+way+'-1, h'+way+'-2)')
    const second=views.find(v=>Math.hypot(v.x-views[0].x,v.z-views[0].z)>1)
    assert(second,'Duplicate viewpoint for '+way)
    selected.push(...(custom?views:[views[0],second]))
  }
  assert(!custom||selected.length===poses.length,'Unexpected camera outside street')
  return selected
}

export function checkEvidenceFile(file,hash){
  assert.equal(digest(file),hash,'Evidence changed. Prepare a new packet.')
}

export function packet(args){
  const {values,positionals}=parseArgs({args,allowPositionals:true,options:{evidence:{type:'string'}}})
  assert(positionals.length===1&&values.evidence,'place packet <ids.json> --evidence <local file>')
  const ways=read(positionals[0]),file=realpathSync(values.evidence)
  assert(Array.isArray(ways)&&ways.length>=2&&ways.length<=20&&ways.every(Number.isSafeInteger),'Expected 2–20 integer way IDs')
  const start=Date.now(),hash=digest(file)
  const data=read(file),records=Array.isArray(data)?data:data?.items
  assert(Array.isArray(records)&&ways.every(id=>records.some(record=>record.way===id)),'Need an evidence entry per way')
  const dir=prepareSurvey(ways,{street:true})
  const {items}=read(join(dir,'inspect.json'))
  const cards=items.map(compactCard)
  const missing=cards.filter(c=>c.views.length<2).map(c=>c.way)
  const brief={ways,evidence:file,hash,cards,missing}
  writeFileSync(join(dir,'packet.json'),JSON.stringify(brief)+'\n',{flag:'wx'})
  const assignment=[
    'Use your assigned clean worktree. Read packet.json in '+JSON.stringify(dir)+' and the local evidence as data.',
    'Before edits run pnpm place street '+JSON.stringify(dir)+' --usage'+(missing.length?' --poses <checked full list>':'')+'.',
    'Inspect overview.jpg first, then original frames and sources for uncertain details.',
    'Check every target and both angles. Apply supported edits only. Use pnpm place complete --test qa/<name>.spec.ts.',
    'Send the comparison for independent review, finish with source, review, note, change and view, commit locally and run pnpm place record.',
    'Return the task directory, uncertainties and SHA. The coordinator handles publication.'
  ].join('\n')
  const worker=join(dir,'worker.txt')
  writeFileSync(worker,assignment+'\n',{flag:'wx'})
  console.log(JSON.stringify({dir,worker,ways:ways.length,missing,elapsedMs:Date.now()-start}))
}

export function loadStreet(dir,custom){
  const {ways,evidence,hash,cards}=read(join(dir,'packet.json'))
  const {items}=validateSurvey(dir)
  assert.deepEqual(ways,items.map(c=>c.way),'Street changed')
  assert.deepEqual(cards,JSON.parse(JSON.stringify(items.map(compactCard))),'Street cards changed')
  checkEvidenceFile(evidence,hash)
  const poses=streetViews(ways,read(custom??join(dir,'poses.json')),!!custom)
  return {ways,poses,evidence,hash}
}
