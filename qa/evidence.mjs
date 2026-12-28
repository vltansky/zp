import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,readFileSync,realpathSync,writeFileSync} from 'node:fs'
import {join,resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import assert from 'node:assert/strict'
import {hashStandalone} from './harness.mjs'
import {validate,checkShot} from '../tools/evidence/survey.mjs'

const {positionals,values:o}=parseArgs({allowPositionals:true,options:{
  out:{type:'string'},current:{type:'string'},base:{type:'string'},refs:{type:'string'},game:{type:'string'},map:{type:'boolean'}
}})
assert(positionals.length===1&&o.out,'pnpm evidence <manifest.json> --out <new directory> [--current <capture>] [--base <capture>] [--refs <references>] [--map]')
assert(!(o.map&&(o.base||o.game||o.current))&&!(o.current&&o.game),'Choose one of --map, --current or --game. --base needs a capture.')
const read=file=>readFileSync(file,'utf8')
const json=file=>JSON.parse(read(file))
const survey=json(positionals[0])
validate(survey)
const dir=resolve(o.out)
const poses=survey.views.map(v=>v.pose)
// Prefer an explicit archive, then this checkout. Never copy third-party files to the report.
const worktrees=execFileSync('git',['worktree','list','--porcelain','-z'],{encoding:'utf8'})
  .split('\0').filter(s=>s.startsWith('worktree ')).map(s=>join(s.slice(9),'references'))
const roots=[...new Set([o.refs,process.env.ZP_REFERENCES,'references',...worktrees].filter(Boolean)
  .filter(existsSync).map(p=>realpathSync(p)))]
function locate(file){
  for(const root of roots){
    const p=join(root,file)
    if(!existsSync(p))continue
    const real=realpathSync(p)
    if(real.startsWith(root+sep))return pathToFileURL(real).href
  }
  console.warn('No local photo:',file)
  return null
}
const photos=survey.views.map(v=>locate(v.file))
function verify(folder){
  const saved=json(join(folder,'poses.json')),result=json(join(folder,'results.json'))
  assert.deepEqual(result.errors,[])
  return poses.map(p=>{
    const row=result.report.find(r=>r.id===p.id)
    checkShot(p,saved.find(r=>r.id===p.id),row)
    const png=join(folder,p.id+'.png')
    const bytes=readFileSync(png)
    assert.equal(bytes.readUInt32BE(16),p.viewportWidth??1120,p.id)
    assert.equal(bytes.readUInt32BE(20),p.viewportHeight??680,p.id)
    return pathToFileURL(png).href
  })
}
const base=o.base&&resolve(o.base)
const before=base&&verify(base)
const previous=base&&json(join(base,'capture.json'))
// Fail on a reused directory before Chrome can overwrite the approved baseline.
mkdirSync(resolve(dir,'..'),{recursive:true})
mkdirSync(dir)
const save=(name,body)=>writeFileSync(join(dir,name),body)
let current,sha256
if(o.current){
  const folder=resolve(o.current)
  current=verify(folder)
  sha256=json(join(folder,'capture.json')).sha256
}else if(!o.map){
  const game=await hashStandalone(o.game)
  sha256=game.sha256
  const input=join(dir,'views.json')
  save('views.json',JSON.stringify(poses))
  execFileSync(process.execPath,['qa/layers.mjs',dir,game.path,input],{stdio:'inherit'})
  verify(dir)
  current=poses.map(p=>p.id+'.png')
  save('capture.json',JSON.stringify({sha256,base:previous?.sha256}))
}
if(!o.map)assert([sha256,...(base?[previous.sha256]:[])].every(h=>/^[a-f0-9]{64}$/.test(h)),'Invalid capture hash')
const city=json('data/city.json')
const points=[...survey.objects.map(t=>t.game),...survey.views.map(v=>[v.pose.x,v.pose.z]),
  ...survey.views.filter(v=>v.camera).map(({camera:c})=>[c.x,c.z])]
const nearby=({p})=>p.some(([x,z])=>points.some(([u,v])=>Math.abs(x-u)<180&&Math.abs(z-v)<180))
const roads=city.roads.filter(nearby).map(({p,w})=>({p,w}))
const blocks=city.buildings.filter(nearby).map(b=>b.p)
const payload={survey,photos,before,current,sha256,base:previous?.sha256,roads,blocks}
const template=name=>read(join('tools/evidence',name))
// Inline the shared model so file:// works offline without a service or module fetch.
save('index.html',template('viewer.html')
  .replace('/*MODEL*/',()=>template('survey.mjs'))
  .replace('/*PAYLOAD*/',()=>JSON.stringify(payload).replaceAll('<','\\u003c')))
console.log(pathToFileURL(join(dir,'index.html')).href)
