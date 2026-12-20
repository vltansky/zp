// Audit the entire named avenue, including the southern bend and station.
// Run from the game root. An optional output path saves the full inventory.
import {writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,inside,nearest,distance} from '../src/geography.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const {roads,buildings}=world.city
const corridor=220
const edges=roads.filter(r=>r.name==='Соборний проспект').flatMap(r=>r.p.slice(1).map((b,i)=>[r.p[i],b]))
if(!edges.length)throw Error('Missing avenue centreline')
const away=p=>Math.min(...edges.map(([a,b])=>distance(p,nearest(...p,a,b))))
const homes=buildings.filter(b=>['apartments','residential','dormitory'].includes(b.type)&&b.p.some(p=>away(p)<=corridor))
  .map(b=>({id:b.id,number:b.number,doors:(world.doors.get(b)??[]).map(d=>d.source),
    links:(world.walkPlans.get(b)??[]).filter(d=>d.to).length,approaches:world.approaches.filter(a=>a.buildingId===b.id).length}))

// Keep equipment separate from the footprint inventory. An estimated
// playground outline does not establish the type or age of its equipment.
const playgrounds=(world.city.details??[]).filter(d=>d.kind==='playground'&&d.play?.length&&
  d.p.some(p=>away(p)<=corridor)).map(d=>({id:d.id,estimated:!!d.estimated,units:d.play.map(p=>p.kind)}))

// Test the actual wall query on the road axis, not just polygon overlap.
// A positive length can also be an indoor path, canopy or misaligned way.
const pairs=new Map()
for(const road of roads){
  if(!['service','footway','path','residential','pedestrian'].includes(road.type))continue
  for(let i=1;i<road.p.length;i++){
    const a=road.p[i-1],b=road.p[i],length=distance(a,b),n=Math.ceil(length*4)
    if(away(a)>corridor+length)continue
    for(let k=0;k<n;k++){
      const p=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]
      const walls=world.near(...p).walls.filter(b=>inside(...p,b.p))
      if(!walls.length||away(p)>corridor)continue
      const blocked=world.wall(...p,.32)
      for(const building of walls){
        const key=road.id+'/'+building.id
        if(!pairs.has(key))pairs.set(key,{road:road.id,building:building.id,kind:road.type,first:p,length:0,blocked:0})
        const pair=pairs.get(key)
        pair.length+=length/n
        if(blocked)pair.blocked+=length/n
      }
    }
  }
}
const crossings=[...pairs.values()]
console.log({homes:homes.length,withoutRecords:homes.filter(b=>!b.doors.length&&!b.approaches).length,
  playgrounds:playgrounds.length,units:playgrounds.reduce((n,d)=>n+d.units.length,0),
  links:homes.reduce((n,b)=>n+b.links,0),withoutLinks:homes.filter(b=>!b.links).length,
  blocked:crossings.filter(c=>c.blocked>0).length,roads:new Set(crossings.map(c=>c.road)).size,pairs:pairs.size})
console.table(crossings.filter(c=>c.blocked>0).map(({road,building,kind,blocked})=>({road,building,kind,metres:blocked.toFixed(1)})))
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify({homes,crossings,playgrounds},null,2)+'\n')
