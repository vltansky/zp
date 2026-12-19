import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'

const read=name=>JSON.parse(readFileSync('data/'+name+'.json','utf8'))
const {addresses,streets}=read('addresses')
const city=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')))
const world=new World(city)
const byId=new Map(city.buildings.map(b=>[b.id,b]))
const name='Соборний проспект'
const segments=city.roads.filter(r=>r.name===name&&r.w>=7)
  .flatMap(r=>r.p.slice(1).map((p,i)=>[r.p[i],p]))
const centre=ring=>[0,1].map(k=>ring.reduce((s,p)=>s+p[k],0)/ring.length)
// Cross sections at Zaporizka, Metalurhiv, Shevchenka and Haharina.
// Both carriageways are used for lateral distance. Do not throw out the
// corners or the second row of houses just because their street differs.
const axis=([x,z])=>.773*x+.634*z
const [start,metal,shev,end]=[[-1360,-1640],[-437,-896],[497,-136],[2588,1562]].map(axis)
function sector(p){
  const t=axis(p)
  if(t<start-100||t>end+100)return
  let d=Infinity
  for(const [[x,z],[u,v]] of segments){
    const dx=u-x,dz=v-z
    const f=Math.min(1,Math.max(0,((p[0]-x)*dx+(p[1]-z)*dz)/(dx*dx+dz*dz||1)))
    d=Math.min(d,Math.hypot(p[0]-x-f*dx,p[1]-z-f*dz))
  }
  return {zone:t<metal?1:t<shev?2:3,d:Math.round(d),t}
}
const entries=new Map()
const assigned=new Set()
const ringContains=([x,z],ring)=>{
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [u,v]=ring[i],[a,b]=ring[j]
    if((v>z)!==(b>z)&&x<(a-u)*(z-v)/(b-v)+u)hit=!hit
  }
  return hit
}
// OSM addresses often belong to shops, not the apartment block. A node
// ID has an independent namespace. Never join it to a way by number alone.
function findBuilding(key,number,p){
  const direct=/^[wr]/.test(key)&&byId.get(Number(key.slice(1)))
  if(direct&&(!direct.number||direct.number===number))return [direct,'osm']
  const containing=city.buildings.filter(b=>ringContains(p,b.p)&&(!b.number||b.number===number))
  if(containing.length===1)return [containing[0],'inside']
  const near=city.buildings.filter(b=>b.number===number&&b.p.some(([x,z])=>Math.hypot(p[0]-x,p[1]-z)<50))
  return near.length===1?[near[0],'candidate']:[null,'review']
}
for(const [s,n,x,z,key] of addresses){
  const street=streets[s][0],p=[x,z],band=sector(p)
  if(!band||street!==name&&band.d>220)continue
  const [b,match]=findBuilding(key,n,p)
  if(b&&match!=='candidate')assigned.add(b.id)
  entries.set([key,street,n].join('/'),{key,street,number:n,band,b,match})
}
for(const b of city.buildings){
  if(!['residential','apartments','house','dormitory','yes'].includes(b.type)||assigned.has(b.id))continue
  const band=sector(centre(b.p))
  if(!band||band.d>220)continue
  const key='game/'+b.id
  entries.set(key,{key,street:'',number:b.number||'',band,b,match:'footprint'})
}
const rows=[...entries.values()].sort((a,b)=>a.band.t-b.band.t).map(({key,street,number,band,b,match})=>{
  const doors=b?world.doors.get(b)??[]:[]
  return {zone:band.zone,key,street,number,match,building:b?.id,type:b?.type??'unmatched',plannedDoors:doors.length,
    mapped:doors.filter(d=>d.source==='mapped').length}
})
const objects=[]
for(const a of city.details.filter(d=>d.kind==='playground').concat(city.areas.filter(a=>a.type==='flowerbed'))){
  const band=sector(centre(a.p))
  if(!band||band.d>220)continue
  objects.push({zone:band.zone,id:a.id,kind:a.kind||a.type,units:a.play?.map(x=>x.kind)})
}
const municipal=read('municipalPlay').filter(s=>(sector([s.x,s.z])?.d??Infinity)<=220)
const count=(items,key)=>Object.fromEntries([...new Set(items.map(i=>i[key]))].map(v=>[v,items.filter(i=>i[key]===v).length]))
for(const z of [1,2,3]){
  const all=rows.filter(r=>r.zone===z),on=all.filter(r=>r.street===name)
  console.log(z,all.length,on.length,on.map(r=>r.number).join(' '),count(objects.filter(o=>o.zone===z),'kind'))
}
console.log(count(rows,'type'),municipal.length,objects.filter(o=>o.kind==='playground'&&!o.units?.length).length)
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify({rows,objects,municipal:municipal.map(s=>s.ways)},null,2)+'\n')

