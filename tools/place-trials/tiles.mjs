import {gzipSync} from 'node:zlib'
import {writeFileSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
const {region}=await import(resolve('qa/cityInspect.mjs'))
const {centre}=await import(resolve('qa/cityFacts.mjs'))
const {select,streetReach}=await import(resolve('src/streamPolicy.ts'))
const {World}=await import(resolve('src/geography.ts'))
const {size}=await import(resolve('src/grid.ts'))
const city=JSON.parse(readFileSync('data/city.json'))
const world=new World(structuredClone(city))
const gz=x=>gzipSync(JSON.stringify(x),{level:6}).length
const kosmos=([x,z])=>6800<x&&x<9500&&6000<z&&z<8200
const baburka=region('baburka')
const hash=(x,z)=>x+':'+z
const stats=a=>{a.sort((x,y)=>x-y);return {p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],mean:a.reduce((u,v)=>u+v,0)/a.length}}
const sum=a=>a.reduce((u,v)=>u+v,0)
const result={sha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),size,method:'gzip level 6, raw district building objects only, bbox intersections as in world.walls. Cold mobile quality 1, streetReach(true,1,1), 130 m nearPages. No network, header, index or frame measurements. District edges clipped. Sample 256 roads per district at the first segment midpoint, 4 headings. Reference is the union of district building bboxes intersecting requested 128m pages.'}
for(const [district,inside] of Object.entries({kosmos,baburka})){
 const houses=city.buildings.filter(b=>inside(district==='kosmos'?b.p[0]:centre(b.p)))
 const records=houses.map(({p})=>{
   const xs=p.map(v=>v[0]),zs=p.map(v=>v[1])
   return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
 })
 const all=gz(houses)
 const roads=city.roads.filter(r=>r.p.length>1&&['primary','secondary','residential','tertiary','unclassified','living_street'].includes(r.type))
 .map(r=>centre(r.p.slice(0,2))).filter(inside).sort(([x,z],[xx,zz])=>x-xx||z-zz)
 const sample=Array.from({length:Math.min(roads.length,256)},(_,i)=>roads[Math.floor(i*roads.length/Math.min(roads.length,256))])
 const views=sample.flatMap(([x,z])=>[0,1,2,3].map(k=>select(world,new Map(),x,z,k*Math.PI/2,1,k*Math.PI/2,130,0,streetReach(true,1,1)).queue))
 function partition(s,owner){
   const map=new Map()
   for(const [index,[x,z,u,v]] of records.entries()){
     const xs=owner?[(x+u)/2,(x+u)/2]:[x,u],zs=owner?[(z+v)/2,(z+v)/2]:[z,v]
     for(let i=Math.floor(xs[0]/s);i<=Math.floor(xs[1]/s);i++)for(let j=Math.floor(zs[0]/s);j<=Math.floor(zs[1]/s);j++){
       const id=hash(i,j)
       if(!map.has(id))map.set(id,{rows:[]})
       map.get(id).rows.push(index)
     }
   }
   for(const t of map.values())t.bytes=gz(t.rows.map(i=>houses[i]))
   return map
 }
 function pick(map,v,s){return [...new Set(v.map(({i,j})=>map.get(hash(Math.floor(i*size/s),Math.floor(j*size/s)))).filter(Boolean))]}
 const cells=partition(size,false)
 const expected=views.map(v=>new Set(pick(cells,v,size).flatMap(t=>t.rows)))
 const measures=[]
 for(const s of [128,256,512,1024])for(const owner of [false,true]){
   const tiles=partition(s,owner)
   const values=views.map((v,k)=>{
     const selected=pick(tiles,v,s)
     const ids=selected.flatMap(t=>t.rows)
     const idsSet=new Set(ids)
     return {n:selected.length,bytes:sum(selected.map(t=>t.bytes)),duplicates:ids.length-idsSet.size,misses:[...expected[k]].filter(x=>!idsSet.has(x)).length,extra:[...idsSet].filter(x=>!expected[k].has(x)).length}
   })
   const agg=Object.fromEntries(Object.keys(values[0]).map(k=>[k,stats(values.map(v=>v[k]))]))
   const tileBytes=sum([...tiles.values()].map(t=>t.bytes))
   const copies=sum([...tiles.values()].map(t=>t.rows.length))
   measures.push({s,mode:owner?'owner_only':'bbox',tileCount:tiles.size,allTilesGzipBytes:tileBytes,allTilesOverheadPercent:100*(tileBytes/all-1),extraCopies:copies-houses.length,meanSavingsPercent:100*(1-agg.bytes.mean/all),viewsWithMisses:values.filter(v=>v.misses).length,...agg})
 }
 result[district]={districtGzipBytes:all,houses:houses.length,roadLocations:sample.length,views:views.length,expected:stats(expected.map(r=>r.size)),measures}
 console.log(district,all,houses.length,sample.length,views.length)
 console.table(measures.map(r=>({s:r.s,mode:r.mode,all:r.allTilesGzipBytes,overhead:Math.round(r.allTilesOverheadPercent),extra:r.extraCopies,mean:Math.round(r.bytes.mean),pctSaved:r.meanSavingsPercent.toFixed(2),p95:r.bytes.p95,files:r.n.mean.toFixed(1),dups:r.duplicates.mean.toFixed(1),misses:r.viewsWithMisses})))
}
writeFileSync(resolve(process.argv[2],'tiles.json'),JSON.stringify(result,null,2)+'\n')
