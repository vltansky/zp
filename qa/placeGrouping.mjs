// Keep shared observation files together, then pack remaining nearby ways.
// These are scheduling hints, never inferred facts or substitutions for missing ways.
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {centre} from './cityFacts.mjs'

const limit=8
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const west=(a,b)=>a.x-b.x||a.z-b.z||a.id-b.id

function groups(items){
  const result=[]
  for(let i=0;i<items.length;i+=limit)result.push(items.slice(i,i+limit).map(p=>p.id))
  return result
}

// Traversing east from the westernmost remaining building lets us stop once
// the next x coordinate is farther than our last neighbour, even at equal z.
function nearby(items){
  items.sort(west)
  const result=[],used=new Set()
  for(const [i,a] of items.entries()){
    if(used.has(a))continue
    const close=[]
    for(let j=i+1;j<items.length;j++){
      const b=items[j],dx=b.x-a.x
      if(close.length===limit-1&&dx*dx>close.at(-1).d)break
      if(used.has(b))continue
      const d=dx*dx+(b.z-a.z)**2
      if(close.length===limit-1&&d>=close.at(-1).d)continue
      close.push({b,d})
      close.sort((p,q)=>p.d-q.d)
      if(close.length===limit)close.pop()
    }
    for(const {b} of close)used.add(b)
    result.push([a.id,...close.map(p=>p.b.id)])
  }
  return result
}

export function groupWays(ids,root=join(import.meta.dirname,'..')){
  if(!Array.isArray(ids)||ids.some(id=>!Number.isSafeInteger(id)||id===0))throw Error('Expected integer way IDs')
  const wanted=new Set(ids)
  if(wanted.size<2)return wanted.size?[[...wanted]]:[]
  const points=new Map(),files=new Map(),seen=join(root,'qa/seen')
  for(const {id,p} of read(join(root,'data/city.json')).buildings){
    if(!wanted.has(id))continue
    if(points.has(id)){points.set(id,null);continue}
    const [x,z]=centre(p)
    points.set(id,{id,x,z})
  }
  for(const file of readdirSync(seen).filter(f=>f.endsWith('.json')).sort()){
    for(const {way} of read(join(seen,file)).items)
      if(wanted.has(way)&&!files.has(way))files.set(way,file)
  }
  const labeled=[],remaining=[],unknown=[]
  for(const id of wanted){
    const point=points.get(id)
    if(files.has(id))labeled.push({...point,id,file:files.get(id)})
    else if(point)remaining.push(point)
    else unknown.push({id})
  }
  labeled.sort((a,b)=>a.file.localeCompare(b.file)||(a.x??Infinity)-(b.x??Infinity)||a.id-b.id)
  return [...groups(labeled),...nearby(remaining),...groups(unknown)]
}
