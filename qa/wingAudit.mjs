import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {walls} from '../src/storefronts.ts'
import {stairBays} from '../src/stairBays.ts'

const data=gunzipSync(Buffer.from(cityPayload(),'base64')).toString()
const world=new World(JSON.parse(data))
const controls=new Map()
const wings=[],cases=[]
for(const [b,doors] of world.doors){
  if(b.p.length>=5&&doors[0].source==='mapped')controls.set(b.id,b.entrances)
  if(doors[0].source==='wing')wings.push({id:b.id,doors})
  const levels=b.levels??(b.type==='apartments'?5:2)
  for(const face of walls(b)){
    const n=Math.floor(face.length/(levels>5?3.17:3.44))
    if(!n)continue
    const coords=doors.filter(d=>distance(d.p,nearest(...d.p,face.a,face.end))<.25).map(d=>distance(face.a,d.p))
    const layout=stairBays(face.length,n,coords)
    if(!layout)continue
    for(const x of coords){
      assert.ok(layout.some(bay=>bay.entry&&bay.x===x))
      for(const bay of layout)if(!bay.entry)assert.ok(Math.abs(bay.x-x)-bay.span/2>=1.399,b.id+' intrudes into stair')
    }
    cases.push({id:b.id,stairs:coords.length})
  }
}

// Separate worlds keep all measured entrances in the playable copy.
// Hiding only the nodes tests facade selection against the mapped positions.
const city=JSON.parse(data)
for(const b of city.buildings)if(controls.has(b.id))delete b.entrances
const hidden=new World(city),proposals=[]
for(const [b,doors] of hidden.doors){
  const points=controls.get(b.id)
  if(!points||doors[0].source!=='wing')continue
  for(const {p} of doors){
    const onWall=walls(b).some(f=>distance(p,nearest(...p,f.a,f.end))<.05&&
      points.some(q=>distance(q,nearest(...q,f.a,f.end))<.29))
    proposals.push({id:b.id,onWall,error:Math.min(...points.map(q=>distance(q,p)))})
  }
}
const result={wings:wings.length,paths:wings.flatMap(w=>w.doors).length,
  rows:cases.length,stairs:cases.reduce((s,c)=>s+c.stairs,0),controls:controls.size,proposals}
console.log(JSON.stringify(result,null,2))
assert.ok(wings.length&&cases.length&&proposals.length)
assert.ok(proposals.every(p=>p.onWall))
