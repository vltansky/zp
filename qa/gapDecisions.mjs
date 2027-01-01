// Decisions about what the game still lacks, one file per batch of finds.
// A single list made every parallel branch edit the same top lines.
//
//   node qa/gapDecisions.mjs port <commit> <batch>   move that commit's edits of the old qa/gapDecisions.json here
//
// _kinds.json settles whole OSM kinds. Every other file is {"places": [...]}.
// Keep one place per line, so Git merges edits of different places.
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join,resolve} from 'node:path'

const root=resolve(import.meta.dirname,'..'),old='qa/gapDecisions.json'
export const folder=join(root,'qa/gapDecisions')
const json=path=>{
  try{return JSON.parse(readFileSync(path,'utf8'))}
  catch(error){throw Error(path+': '+error.message)}
}

export function batches(dir=folder){
  return new Map(readdirSync(dir).filter(name=>name.endsWith('.json')&&name!=='_kinds.json').sort()
    .map(name=>[name.slice(0,-5),json(join(dir,name)).places]))
}

// A rebase of an older branch can bring the single list back. Reading only
// the folder would then lose that branch's decisions without a word.
export function loadDecisions(dir=folder,single=join(root,old)){
  if(existsSync(single))throw Error(`${old} is now the folder qa/gapDecisions/. During a rebase run: node qa/gapDecisions.mjs port REBASE_HEAD <batch>, then git rm ${old}. Otherwise move your places to qa/gapDecisions/<batch>.json and delete the file.`)
  const places=[],home=new Map()
  for(const [batch,rows] of batches(dir))for(const place of rows){
    if(home.has(place.id))throw Error(`Place ${place.id} is in both ${home.get(place.id)}.json and ${batch}.json in qa/gapDecisions/. Keep one.`)
    home.set(place.id,batch)
    places.push(place)
  }
  return {...json(join(dir,'_kinds.json')),places}
}

const line=row=>'  {'+Object.entries(row).map(([key,value])=>JSON.stringify(key)+': '+(Array.isArray(value)?'['+value.map(v=>JSON.stringify(v)).join(', ')+']':JSON.stringify(value))).join(', ')+'}'
export const format=places=>'{\n "places": [\n'+places.map(line).join(',\n')+'\n ]\n}\n'

// Three-way move: only what changed between `before` and `after` is applied.
// A place edited on both sides is reported and left as it is.
export function port(before,after,current,batch){
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
  const was=new Map(before.places.map(p=>[p.id,p])),now=new Map(after.places.map(p=>[p.id,p]))
  const files=new Map([...current].map(([name,rows])=>[name,[...rows]])),touched=new Set(),problems=[]
  const find=id=>{
    for(const [name,rows] of files){
      const index=rows.findIndex(p=>p.id===id)
      if(index>=0)return {name,rows,index}
    }
  }
  for(const id of new Set([...was.keys(),...now.keys()])){
    const from=was.get(id),to=now.get(id)
    if(same(from,to))continue
    const at=find(id),here=at?.rows[at.index]
    if(same(here,to))continue
    if(!same(here,from)){problems.push(`place ${id} changed on both sides, merge it by hand: ${JSON.stringify(to??'deleted')}`);continue}
    if(!to)at.rows.splice(at.index,1)
    else if(at)at.rows[at.index]=to
    else{
      if(!files.has(batch))files.set(batch,[])
      files.get(batch).push(to)
    }
    touched.add(at?.name??batch)
  }
  for(const key of ['note','noise','kinds'])if(!same(before[key],after[key]))problems.push(`"${key}" changed, copy the edit to qa/gapDecisions/_kinds.json by hand`)
  return {files:new Map([...files].filter(([name])=>touched.has(name))),problems}
}

if(import.meta.main){
  const [command,commit,batch]=process.argv.slice(2)
  if(command!=='port'||!commit||!/^[a-z0-9][a-z0-9-]*$/.test(batch??'')){
    console.error('Usage: node qa/gapDecisions.mjs port <commit> <batch>, where batch is a lowercase file name such as aviation-college')
    process.exit(2)
  }
  const show=ref=>JSON.parse(execFileSync('git',['show',ref+':'+old],{cwd:root,encoding:'utf8',maxBuffer:1<<26}))
  const {files,problems}=port(show(commit+'^'),show(commit),batches(),batch)
  for(const [name,places] of files){
    writeFileSync(join(folder,name+'.json'),format(places))
    console.log('Updated qa/gapDecisions/'+name+'.json')
  }
  if(!files.size&&!problems.length)console.log('Nothing to move, every edit is already here.')
  for(const problem of problems)console.error(problem)
  if(problems.length)process.exitCode=1
  else console.log(`Next: git rm ${old} && git add qa/gapDecisions`)
}
