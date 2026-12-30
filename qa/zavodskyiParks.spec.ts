import assert from 'node:assert/strict'
import test from 'node:test'
import {benchAngle} from '../src/benchPlan.ts'
import {distance,nearest} from '../src/geography.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {palaceLamps,biryukPines,withZavodskyiParks} from '../src/places/scenery/zavodskyiParks.ts'
import {surveyWorld} from './surveyWorld.ts'
import type {Point} from '../src/types.ts'

const w=surveyWorld.world
const road=(id:number)=>w.city.roads.find(r=>r.id===id)!
function openWalk(id:number){
  const {p}=road(id)
  for(let i=1;i<p.length;i++){
    const [x,z]=p[i-1],[u,v]=p[i],length=distance(p[i-1],p[i])
    for(let d=0;d<=length;d+=.5){
      const a=x+(u-x)*d/length,b=z+(v-z)*d/length
      assert.ok(!w.wall(a,b,.4)&&!w.wet(a,b),String([id,a,b]))
    }
  }
}
function offWalk(p:Point){
  assert.ok(!w.wall(...p,.6)&&!w.wet(...p))
  for(const e of w.near(...p).edges)
    assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.7,String([p,e.r.id]))
}

test('the five seats beside the palace promenade face its wide section, including the corner seat',()=>{
  const main=road(1455413613)
  assert.ok(main.w>=12)
  const ids=[13207003147,13207003148,13207003149,13207003150,13313040973]
  for(const node of ids){
    const {p}=w.city.items.find(i=>i.node===node)!
    const [x,z]=p,[u,v]=nearest(x,z,main.p[0],main.p[1])
    const a=benchAngle(p,w.near(x,z).edges,-100)
    assert.ok(distance(p,[u,v])>main.w/2+1)
    assert.ok(((u-x)*Math.sin(a)+(v-z)*Math.cos(a))/distance(p,[u,v])>.99,String(node))
  }
})

test('the palace side walk joins the fountain loop and the lights stay off the paving',()=>{
  const main=road(1455413613),loop=road(-1455413614),side=road(-1455413615)
  assert.deepEqual(side.p[0],main.p[0])
  assert.ok(loop.p.includes(side.p.at(-1)!))
  assert.deepEqual(loop.p[0],loop.p.at(-1))
  for(const id of [1455413613,-1455413613,-1455413614,-1455413615])openWalk(id)
  assert.ok(palaceLamps.length>=6)
  for(const p of palaceLamps){
    offWalk(p)
    assert.equal(parkWalks(w,w.near(...p)).filter(f=>f.kind==='lamp'&&f.x===p[0]&&f.z===p[1]).length,1)
  }
})

test('the two park walks reunite at both ends with a conifer row between them and one opposite',()=>{
  const main=road(445052437),side=road(-445052438)
  const entry=road(1481391061)
  assert.ok(entry.p.includes(side.p[0])&&main.p.includes(side.p.at(-1)!))
  assert.deepEqual(entry.p.at(-1),main.p[2])
  for(const r of [main,side])openWalk(r.id)
  const middle=biryukPines.filter(([x,z])=>distance([x,z],nearest(x,z,side.p[0],side.p[1]))<6)
  assert.ok(middle.length>19&&biryukPines.length-middle.length>19)
  for(const [x,z] of biryukPines)offWalk([x,z])
})

test('preparing the split park walks again preserves all points and road IDs',()=>{
  const again=withZavodskyiParks(w.city)
  assert.equal(again.roads.length,w.city.roads.length)
  assert.ok(again.roads.every((r,i)=>r===w.city.roads[i]))
})
