import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {shopfronts,walls} from '../src/storefronts.ts'
import {courtArches} from '../src/courtyardArchPlan.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
const block=(id:number)=>w.city.buildings.find(b=>b.id===id)!
test('the Vernadskyi office block rises above its shops and retains its pedestrian passage',()=>{
  assert.equal(buildingStyle(block(60905886)).levels,5)
  const wing=block(60905879)
  assert.equal(buildingStyle(wing).levels,5)
  assert.ok(courtArches.get(wing)?.walkOnly)
  assert.equal(shopfronts.get(wing)?.get(wing.p[0])?.length,2)
})

test('shop infill stops at named tenants, the opening and the outer corners',async()=>{
  const {freeBays}=await import('../src/vernadskyi.ts')
  const wing=block(60905879)
  const front=walls(wing).find(v=>v.a===wing.p[0])!
  const tenants=shopfronts.get(wing)!.get(front.a)!
  const gate=courtArches.get(wing)!
  const x=Math.hypot(gate.x-front.a[0],gate.z-front.a[1])
  const holes=[...tenants,{center:x,width:gate.half*2+1.4}]
  const bays=freeBays(front.length,holes)
  assert.ok(bays.length>20)
  for(const {center,width} of bays){
    assert.ok(center-width/2>=.14&&center+width/2<=front.length-.14)
    assert.ok(holes.every(o=>Math.abs(center-o.center)>(o.width+width)/2))
  }
  assert.deepEqual(freeBays(12,[{center:6,width:12}]),[])
})

test('the office windows do not sample door, fan or house-number atlas cells at any distance',async()=>{
  const {universFront}=await import('../src/vernadskyi.ts')
  for(const lod of [0,1,2]){
    const cells:number[]=[]
    const face={
      x:0,z:0,u:1,v:0,length:60,batches:{glass:{quad(){}}},
      pane(_x:number,_y:number,_w:number,_h:number,_d:number,cell:number){cells.push(cell)},
      box(){},panel(){},vertex(){}
    }
    universFront(face as unknown as Parameters<typeof universFront>[0],0,3.62,18.76,lod,()=>0,[])
    assert.equal(cells.length,80)
    assert.ok(cells.every(i=>i>=0&&i<12))
  }
})

test('the last bay under the stationery sign has book shelves at every distance',async()=>{
  const {universFront}=await import('../src/vernadskyi.ts')
  const {interiors}=await import('../src/retail.ts')
  const {p}=block(60905886),length=Math.hypot(p[3][0]-p[0][0],p[3][1]-p[0][1])
  for(const lod of [0,1,2]){
    const rooms:number[]=[]
    const face={
      x:0,z:0,u:1,v:0,length,batches:{glass:{quad(){}}},
      vertex(_buffer:unknown,_point:unknown,_color:number,_u:number,v:number){rooms.push(Math.floor(v))},
      box(){},panel(){},pane(){}
    }
    universFront(face as unknown as Parameters<typeof universFront>[0],0,3.62,18.76,lod,()=>0,[])
    assert.equal(rooms.length,16)
    assert.ok(rooms.slice(-4).every(i=>interiors[i]==='books'))
  }
})
