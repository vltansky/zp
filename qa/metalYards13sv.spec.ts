import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {distance,nearest,World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const world=new World(city)
const player=new Player(world)

test('short surfaced joins connect the two surveyed campus walks to the existing aprons',()=>{
  const ties=[
    {id:1444721772,reference:[-273.49,-1035.70],max:5.5,surface:'asphalt'},
    {id:1436222626,reference:[-252.03,-986.01],max:1,surface:'concrete'}
  ] as const
  for(const {id,reference,max,surface} of ties){
    const survey=city.roads.find(r=>r.id===id)!
    const original=world.city.roads.find(r=>r.id===id)
    const link=world.city.roads.find(r=>r.id===-id)
    assert.deepEqual(original,survey)
    assert.ok(link,String(id))
    assert.equal(link.surface,surface)
    assert.equal(link.type,'footway')
    assert.deepEqual(link.p[0],survey.p.at(-1))
    const [[x,z],[a,b]]=link.p,length=Math.hypot(a-x,b-z)
    assert.ok(distance([a,b],[...reference])<max)
    const ux=(a-x)/length,uz=(b-z)/length
    for(let i=0;i<=16;i++)for(const side of [-.4,0,.4]){
      const t=i/16
      const q:Point=[x+(a-x)*t-uz*side,z+(b-z)*t+ux*side]
      assert.ok(player.free(...q,false),String(q))
    }
  }
})

test('the nearby campus fence and the photographed Medvedieva 4 porch keep their collision',()=>{
  const fence=world.campus.fences.find(f=>f.id==='campus/w163553761/7')
  assert.ok(fence)
  const crossing=nearest(-229.74,-916.62,fence.p[0],fence.p[1])
  assert.ok(world.wall(...crossing,.3))
  const landing:Point=[-296.32,-920.79]
  assert.ok(player.free(...landing,false))
  assert.ok(world.ground(...landing)-world.height(...landing)>.45)
})

test('the Medvedieva 7 courtyard threshold is walkable at the photographed shallow landing',()=>{
  const entry=world.approaches.find(a=>a.buildingId===111976385)
  assert.ok(entry)
  assert.ok(entry.u<-.60&&entry.v>.74,'the threshold faces the residential courtyard on the long wing')
  const at=(d:number):Point=>[entry.x-entry.v*d,entry.z+entry.u*d]
  assert.ok(player.free(...at(.48),false))
  assert.ok(Math.abs(world.ground(...at(.48))-entry.floor)<.001)
  assert.ok(entry.blocked(...at(.48),.9))
  assert.ok(!entry.blocked(...at(2.4),.9))
})
