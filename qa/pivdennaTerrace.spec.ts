import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {pivdennaTerrace} from '../src/pivdennaTerrace.ts'
import type {Batch,Blocker} from '../src/street.ts'
import type {City} from '../src/types.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()) as City)
const batch={rod(){},block(){},stamp(){},shadow(){}} as unknown as Batch
const blocks:Blocker[]=[]
for(const c of world.cells.values())pivdennaTerrace(world,c,batch,blocks,0)

test('the beer terraces stand between the house and the road',()=>{
  assert.ok(blocks.length>20)
  for(const [x,z,r] of blocks){
    assert.ok(!world.wall(x,z,r),'wall '+x+' '+z)
    for(const e of world.near(x,z).edges)if(e.r.name)
      assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+r+1.5,'road '+x+' '+z)
  }
})

test('each terrace leaves a way in from the pavement',()=>{
  // Walk along the front, half a metre outside the rail towards the wall.
  const at=(s:number,v:number)=>[822.33-.629*s+.777*v,-69.87+.777*s+.629*v] as const
  const open=(s:number,front:number)=>[-.6,-.3,0,.3,.6].every(d=>{
    const [x,z]=at(s,front+d)
    return blocks.every(([a,b,r])=>Math.hypot(a-x,b-z)>r+.3)
  })
  for(const [from,to,front] of [[1.5,8.5,3.34],[11.5,24.5,4.14]]){
    let gaps=0
    for(let s=from;s<to;s+=.1)if(open(s,front))gaps++
    assert.ok(gaps>4,'terrace '+from)
  }
})
