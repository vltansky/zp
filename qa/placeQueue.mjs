// Local worktree coordination. Transactions only cover claims, never rendering.
import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {lstatSync,mkdirSync,readFileSync,realpathSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {parseArgs} from 'node:util'
import {groupWays} from './placeGrouping.mjs'
import {indexPhotos} from './cityReferences.mjs'

const read=file=>JSON.parse(readFileSync(file,'utf8'))
const valid=way=>Number.isSafeInteger(way)&&way!==0
const roles=['research','template','custom']
const digest=s=>createHash('sha256').update(s).digest('hex')
const help=`pnpm place queue add <ids.json|inspect.json> [--group name] [--survey dir]
pnpm place queue next [--role research|template|custom] [--group name] [--prepare [--audit] [--usage] [--kind height|storefront|custom] [--poses file]]
pnpm place queue ready <way> <evidence.json> --role template|custom
pnpm place queue prepare <way> [--audit] [--usage] [--kind height|storefront|custom] [--poses file]
pnpm place queue release <way> [--owner original-worktree]
pnpm place queue done <task-dir>
pnpm place queue reopen <way>
pnpm place queue status`

export function home(){
  const repo=execFileSync('git',['rev-parse','--path-format=absolute','--git-common-dir'],{encoding:'utf8'}).trim()
  const dir=join(tmpdir(),'zp-research-'+digest(repo).slice(0,16))
  mkdirSync(dir,{recursive:true,mode:0o700})
  const info=lstatSync(dir)
  if(!info.isDirectory()||process.getuid&&(info.uid!==process.getuid()||(info.mode&0o077)))throw Error('Unsafe queue directory')
  return realpathSync(dir)
}

// A reviewed observation is a hint for a later worker, never a city fact.
// Cache immutable metadata, leaving third-party images in their original archive.
function cache(dir,way,e){
  if(e.way!==way)throw Error('Evidence must match the claimed way')
  const {source,captured,rights,side,findings,occluded,at,heading}=e
  const data=JSON.stringify([{source,captured,rights,at,heading,visible:[{way,side,findings,occluded}]}])
  const folder=join(dir,digest(data))
  mkdirSync(folder,{recursive:true,mode:0o700})
  const path=join(folder,'research.refs.json')
  try{writeFileSync(path,data,{flag:'wx'})}
  catch(err){if(err.code!=='EEXIST'||readFileSync(path,'utf8')!==data)throw err}
  indexPhotos([folder],new Set([way]))
  return folder
}

export function dispatch(dir,root,[action,...args]){
  const flags={add:['group','survey'],next:['role','group','prepare','usage','audit','kind','poses'],ready:['role'],release:['owner'],prepare:['usage','audit','kind','poses'],done:[],reopen:[],status:[]}
  if(!Object.hasOwn(flags,action))throw Error(help)
  const options=Object.fromEntries(flags[action].map(k=>[k,{type:['usage','prepare','audit'].includes(k)?'boolean':'string'}]))
  if(/^-[0-9]+$/.test(args[0]))args.push('--',...args.splice(0,action==='ready'?2:1))
  const {values:v,positionals:p}=parseArgs({args,options,allowPositionals:true})
  if(p.length!==({next:0,status:0,ready:2}[action]??1))throw Error(help)
  const role=v.role??'research',way=Number(p[0])
  if(!roles.includes(role)||action==='ready'&&role==='research')throw Error(help)
  if(action==='next'&&!v.prepare&&(v.kind||v.poses||v.usage||v.audit))throw Error(help)
  if(v.kind&&!['height','storefront','custom'].includes(v.kind))throw Error(help)
  const prepare=job=>({prepare:['reconstruct',String(job.way),'--kind',v.kind??'custom',...(v.usage?['--usage']:[]),...(v.audit?['--audit']:[]),
    ...(v.poses?['--poses',v.poses]:[]),...(job.survey?['--survey',job.survey,'--refresh-on-miss']:[]),
    ...(job.refs?[job.survey?'--research':'--refs',job.refs]:[])]})
  // Resolve and order the selection before locking out other worktrees.
  let ids,order,batch,survey=null
  if(action==='add'){
    const input=read(p[0])
    ids=Array.isArray(input)?input:input.differences
    if(!Array.isArray(ids)||!ids.every(valid))throw Error('Expected a list of integer ways or survey differences')
    batch=v.group??input.district??'default'
    if(v.survey!==undefined){
      survey=realpathSync(v.survey)
      const members=new Set(read(join(survey,'inspect.json')).items.map(item=>item.way))
      if(!ids.every(id=>members.has(id)))throw Error('Survey does not cover the selected ways')
    }
    order=groupWays(ids).flat()
  }
  const db=new DatabaseSync(join(dir,'work.sqlite'),{timeout:5000})
  try{
    db.exec(`CREATE TABLE IF NOT EXISTS jobs (
      way INTEGER PRIMARY KEY, batch TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'research',
      owner TEXT UNIQUE, refs TEXT, handoff TEXT, added INTEGER NOT NULL
    ); BEGIN IMMEDIATE`)
    // Upgrade existing queues in place, retaining active claims and evidence.
    const fields=db.prepare('PRAGMA table_info(jobs)').all().map(f=>f.name)
    if(!fields.includes('position'))db.exec('ALTER TABLE jobs ADD COLUMN position INTEGER')
    if(!fields.includes('survey'))db.exec('ALTER TABLE jobs ADD COLUMN survey TEXT')
    const run=()=>{
      if(action==='status')return {
        groups:db.prepare('SELECT batch,role,count(*) AS total,count(owner) AS active,count(handoff) AS closed FROM jobs GROUP BY batch,role').all(),
        active:db.prepare('SELECT way,batch,role,owner FROM jobs WHERE owner IS NOT NULL').all()}
      if(action==='add'){
        const insert=db.prepare('INSERT OR IGNORE INTO jobs(way,batch,added,position,survey) VALUES(?,?,?,?,?)')
        const start=Date.now()
        let added=0
        for(const [i,id] of order.entries())added+=insert.run(id,batch,start,i,survey).changes
        return {added,skipped:ids.length-added}
      }
      if(action==='reopen'){
        const updated=db.prepare("UPDATE jobs SET handoff=NULL,role='research',refs=NULL,survey=NULL,position=NULL,added=? WHERE way=? AND handoff IS NOT NULL").run(Date.now(),way)
        if(!updated.changes)throw Error('Only a closed job can be reopened')
        return {reopened:way}
      }
      const current=db.prepare('SELECT * FROM jobs WHERE owner=?').get(v.owner??root)
      if(action==='next'){
        if(current){
          if(current.role!==role||v.group!==undefined&&v.group!==current.batch)throw Error('Finish or release way '+current.way+' first')
          if(v.prepare)throw Error('Already claimed '+current.way+'. Check place status before starting a new capture.')
          return current
        }
        const job=db.prepare(`SELECT * FROM jobs WHERE owner IS NULL AND handoff IS NULL AND role=?
          AND (? IS NULL OR batch=?) ORDER BY added,position,way LIMIT 1`).get(role,v.group??null,v.group??null)
        if(!job)return {empty:true,role}
        db.prepare('UPDATE jobs SET owner=? WHERE way=?').run(root,job.way)
        return v.prepare?prepare(job):{...job,owner:root}
      }
      if(!current)throw Error('No claim for this worktree')
      if(action==='done'){
        const task=realpathSync(p[0]),s=read(join(task,'task.json')),row=read(join(task,'handoff.json'))
        if(s.root!==root||s.way!==current.way||row.way!==s.way||row.dir!==task||
          !['verified','unchanged','unresolved'].includes(row.result)||row.dirty!==false||
          !Number.isSafeInteger(s.start)||s.start<current.added)
          throw Error('Expected matching clean handoff. Run place record after committing.')
        db.prepare('UPDATE jobs SET handoff=?,owner=NULL WHERE way=?').run(task,current.way)
        return {way:current.way,result:row.result,task}
      }
      if(current.way!==way)throw Error('Claim belongs to another way')
      if(action==='release'){
        db.prepare('UPDATE jobs SET owner=NULL WHERE way=?').run(way)
        return {released:way}
      }
      if(action==='ready'){
        if(current.role!=='research')throw Error('Only research can route evidence')
        const refs=cache(dir,way,read(p[1]))
        db.prepare('UPDATE jobs SET refs=?,role=?,owner=NULL WHERE way=?').run(refs,role,way)
        return {way,role,refs}
      }
      return prepare(current)
    }
    const result=run()
    db.exec('COMMIT')
    return result
  }finally{db.close()}
}

export async function queue(args,main){
  if(!args.length||['help','--help'].includes(args[0]))return console.log(help)
  const result=dispatch(home(),realpathSync('.'),args)
  if(result.prepare)return main(result.prepare)
  console.log(JSON.stringify(result,null,2))
}
