import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {labWingId} from '../src/places/scenery/myruPlan.ts'
import {Player} from '../src/motion.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))

test('the college wing on вулиця Миру has the three storeys of the 2016 views',()=>{
  const {levels,rise}=buildingStyle(w.city.buildings.find(b=>b.id===labWingId)!)
  assert.equal(levels,3)
  assert.ok(Math.abs(levels*rise-10.5)<.6)
})

test('stone piers divide the railing every five to six metres and the pavement stays clear',()=>{
  const piers=w.city.details!.filter(d=>d.id.startsWith('myru/pier0'))
  assert.ok(piers.length>18,String(piers.length))
  const mid=piers.map(({p:[a,b]})=>[(a[0]+b[0])/2,(a[1]+b[1])/2])
  const gaps=mid.slice(1).map((p,i)=>Math.hypot(p[0]-mid[i][0],p[1]-mid[i][1]))
  assert.ok(gaps.filter(g=>g>5&&g<6).length>=gaps.length-2,gaps.join())
  const player=new Player(w)
  for(const [x,z] of mid){
    player.y=w.ground(x,z)
    assert.ok(!player.free(x,z,false))
    assert.ok(player.free(x-.778*1.2,z-.628*1.2,false),`pavement at ${x},${z}`)
  }
})
