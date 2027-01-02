import {globSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import h3 from 'h3-js'
const {region}=await import(resolve('qa/cityInspect.mjs'))
const {centre,lonLat}=await import(resolve('qa/cityFacts.mjs'))
const data=JSON.parse(readFileSync('data/city.json')).buildings,periods={}
const byWay=new Map()
for(const f of globSync('qa/seen/*.json')){
 const {items}=JSON.parse(readFileSync(f))
 for(const {way} of items){if(!byWay.has(way))byWay.set(way,new Set());byWay.get(way).add(f)}
}
for(const [name,select] of Object.entries({kosmos:b=>{let [x,z]=b.p[0];return x>6800&&x<9500&&z>6000&&z<8200},baburka:b=>region('baburka')(centre(b.p))})){
 const items=data.filter(select).map(b=>{const [x,z]=centre(b.p),[lon,lat]=lonLat([x,z]);return {id:b.id,x,z,hex:h3.latLngToCell(lat,lon,10),grid:Math.floor(x/130)+','+Math.floor(z/130)}})
 const summary=JSON.parse(readFileSync(process.argv[2]+'/batch.json'))
 const ids=summary.perDistrict[name==='baburka'?0:1].ways
 if(!ids.every(w=>items.some(b=>b.id===w)))throw Error(name+' sample outside area')
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
 // Common work units of at most 8. A nearby pair is a proxy for shared context only.
 const group=(arr)=>{const out=[];for(let i=0;i<arr.length;i+=8)out.push(arr.slice(i,i+8));return out}
 const cells=key=>[...Map.groupBy(items,b=>b[key]).values()].flatMap(group)
 const greedy=points=>{
 const nearest=[]
 const pool=new Set(points.toSorted((a,b)=>a.x-b.x||a.z-b.z))
 while(pool.size){
   const a=pool.values().next().value
   pool.delete(a)
   const list=[a,...[...pool].sort((b,c)=>dist(a,b)-dist(a,c)).slice(0,7)]
   nearest.push(list); for(const b of list)pool.delete(b)
 }
 return nearest
 }
 const nearest=greedy(items)
 const labeled=items.filter(b=>byWay.has(b.id)).sort((a,b)=>[...byWay.get(a.id)][0].localeCompare([...byWay.get(b.id)][0])||a.x-b.x)
 const hybrid=[...group(labeled),...greedy(items.filter(b=>!byWay.has(b.id)))]
 const metrics=groups=>{
  const d=[]
  for(const g of groups)for(let i=0;i<g.length;i++)for(let j=0;j<i;j++)d.push(dist(g[i],g[j]))
  d.sort((a,b)=>a-b)
  const touches=groups.reduce((n,g)=>n+new Set(g.flatMap(b=>[...byWay.get(b.id)??[]])).size,0)
  return {filesPerPass:touches,groups:groups.length,avgSize:+(items.length/groups.length).toFixed(2),closePairs:d.filter(n=>n<=100).length,medianMetres:Math.round(d[Math.floor(d.length/2)]),p90Metres:Math.round(d[Math.floor(d.length*.9)])}
 }
 periods[name]={n:items.length,unique:new Set(items.map(b=>b.id)).size,sample:ids,withFiles:items.filter(b=>byWay.has(b.id)).length,distinctFiles:new Set(items.flatMap(b=>[...byWay.get(b.id)??[]])).size,
 hybrid:metrics(hybrid),byFile:metrics(group(items.toSorted((a,b)=>([...byWay.get(a.id)??[]][0]??'~').localeCompare([...byWay.get(b.id)??[]][0]??'~')||a.x-b.x))),
 h3sorted:metrics(group(items.toSorted((a,b)=>a.hex.localeCompare(b.hex)))),raw:metrics(group(items)),byWay:metrics(group(items.toSorted((a,b)=>a.id-b.id))),grid130m:metrics(cells('grid')),h3r10:metrics(cells('hex')),nearest:metrics(nearest)}
}
console.log(periods)
writeFileSync(process.argv[2]+'/geo.json',JSON.stringify(periods,null,2))
