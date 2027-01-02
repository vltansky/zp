// One city inspection per small group. Only the inspection can be shared.
// Each worker still captures and verifies the actual scene in its own tree.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {globSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {archives,facadePhotos,indexPhotos,periodPhotos} from './cityReferences.mjs'

const root=resolve(import.meta.dirname,'..')
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
const write=(dir,name,data)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(data)+'\n',{flag:'wx'})
const hash=value=>createHash('sha256').update(value).digest('hex')

function id(value){
  const n=typeof value==='string'&&/^-?\d+$/.test(value)?Number(value):value
  assert(Number.isSafeInteger(n)&&n!==0,'Expected nonzero integer building IDs')
  return n
}
function ways(ids,street=false){
  assert(Array.isArray(ids)&&ids.length>0&&ids.length<=(street?20:8),street?'Street exceeds 20 buildings':'Survey needs 1–8 buildings')
  const list=ids.map(id)
  assert.equal(new Set(list).size,list.length,'Duplicate way in survey')
  return list
}

// Include the files searched for mentions, not just imported modules. Relative
// names and file bytes let separate checkouts reuse the same survey safely.
function inputs(){
  const digest=createHash('sha256').update(process.version)
  const files=globSync(['src/**/*.ts','data/**/*.{json,bin,mjs,ts}','*.mjs','package.json','pnpm-lock.yaml',
    'docs/places/*.md','qa/*.spec.ts','qa/city*.mjs','qa/{fieldPack,reconstruction,packedCity,sharedPayload}.ts',
    'qa/{placeSurvey,gapDecisions}.mjs','qa/{gapDecisions,seen}/*.json','qa/{gapDecisions,cameras,periodPhotos,facadePhotos}.json',
    'skills/zp-residential-factory/scripts/*.mjs'],{cwd:root})
  for(const file of files.sort())digest.update(file+'\0').update(hash(readFileSync(join(root,file))))
  return digest.digest('hex')
}

function split(report,poses,ids){
  assert.deepEqual(report.items.map(b=>b.way),ids,'Survey targets changed')
  const records=new Map()
  let at=0
  for(const card of report.items){
    const {way,views}=card
    assert(!card.ambiguous&&!card.missing&&Array.isArray(views),'Missing or ambiguous way '+way+' — inspect its parts separately')
    const cameras=views.map(({id},i)=>{
      const pose=poses[at++]
      assert(id==='h'+way+'-'+(i+1)&&pose?.id===id,'Wrong camera for way '+way)
      return pose
    })
    records.set(way,{card,cameras})
  }
  assert.equal(at,poses.length,'Extra survey pose')
  return records
}

// Resolve matching sidecars and known photos again. Unrelated archives and
// newly created worktrees don't invalidate a batch. Missing files, changed
// image bytes and newly available photos for the selected buildings do.
function evidence(items,refs){
  const roots=archives(refs),local=indexPhotos(roots,new Set(items.map(b=>b.way)))
  const files=new Set()
  for(const b of items){
    const rows=local.get(b.way)??[],photos=[...periodPhotos(roots,b.key),...facadePhotos(roots,b.way)]
    if(JSON.stringify([rows,photos])!==JSON.stringify([b.local,b.photos]))throw Error('Survey references changed. Prepare again.')
    for(const photo of [...rows,...photos])if(photo.local)files.add(photo.local)
  }
  return hash(JSON.stringify([...files].sort().map(path=>[path,hash(readFileSync(path))])))
}

export function prepareSurvey(ids,{refs,street=false}={}){
  const list=ways(ids,street),dir=realpathSync(mkdtempSync(join(tmpdir(),'zp-survey-')))
  write(dir,'ways',list)
  const key=inputs()
  const args=['qa/city.mjs','inspect','--list',join(dir,'ways.json'),'--out',dir]
  if(refs)args.push('--refs',resolve(refs))
  const env={...process.env}
  delete env.ZP_TEST_PAYLOAD
  execFileSync(process.execPath,args,{cwd:root,env,stdio:['ignore','ignore','inherit']})
  const report=read(dir,'inspect'),poses=read(dir,'poses')
  split(report,poses,list)
  const images=evidence(report.items,refs)
  assert(key===inputs(),'Inputs changed during inspection. Prepare again.')
  write(dir,'survey',{ids:list,street,key,images,contents:hash(JSON.stringify([report,poses]))})
  return dir
}

function load(dir,{refs}={}){
  const meta=read(dir,'survey'),report=read(dir,'inspect'),poses=read(dir,'poses')
  assert(meta.contents===hash(JSON.stringify([report,poses])),'Survey data changed. Prepare again.')
  const records=split(report,poses,ways(meta.ids,meta.street))
  assert(meta.key===inputs(),'Stale survey inputs. Prepare again.')
  assert(meta.images===evidence(report.items,refs),'Survey photos changed. Prepare again.')
  return {report,records}
}

export function validateSurvey(dir,options={}){
  return load(dir,options).report
}

export function reuseSurvey(dir,way,out,options={}){
  const record=load(dir,options).records.get(id(way))
  assert(record,'Way '+way+' is not in this survey')
  mkdirSync(out)
  write(out,'inspect',record.card)
  write(out,'poses',record.cameras)
  return record.card
}
