import assert from 'node:assert/strict'
import {test} from 'node:test'
import {activities,activityList,nearbyActivities,yardActivities} from '../src/activities.ts'
import {arrivalSpot} from '../src/arrivalSpot.ts'
import {atlasPois} from '../src/atlasPois.ts'
import {cafeSeats} from '../src/cafeSeats.ts'
import {shape} from '../src/controlIcons.ts'
import {distance} from '../src/geography.ts'
import {playSites} from '../src/labourParkMemory.ts'
import {banks,waterAhead} from '../src/pastimes/banks.ts'
import type {Point} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld
const home:Point=[556,503]
const whole=yardActivities(world,[-9000,-9000,9000,9000])

test('every mark on the map has an icon, its own id and a free place to stand',()=>{
  const all=[...activities(),...whole]
  assert.ok(whole.length>300,'yards '+whole.length)
  assert.equal(new Set(all.map(a=>a.id)).size,all.length)
  for(const a of all){
    assert.ok(shape(a.icon),a.icon)
    // Banks are exact standing places, checked by qa/fishing.spec.ts.
    if(!a.id.startsWith('fish/'))assert.ok(arrivalSpot(world,a.p,false),a.id)
  }
})

test('marks stand where the action is',()=>{
  const by=(icon:string)=>activities().filter(a=>a.icon===icon)
  const beer=cafeSeats(world).filter(s=>s.drink==='beer')
  assert.ok(beer.some(s=>distance([s.x,s.z],by('beer')[0].p)<15),'beer is served by the mark')
  assert.deepEqual(by('swing')[0].p,playSites.swings)
  assert.equal(by('fish').length,banks.length)
  for(const {p:[x,z],target:[u,v]=[0,0]} of by('fish'))
    assert.ok(waterAhead({x,z,y:world.ground(x,z),yaw:Math.atan2(u-x,z-v),world},30),'water ahead at '+x)
})

test('a place with a titled mark is not named a second time',()=>{
  const labels=new Set(atlasPois(world).map(p=>p.label))
  assert.ok(labels.has('Думка'))
  for(const a of activities())if(a.titled&&a.icon==='beer')assert.equal(a.current,'Думка')
})

test('the category offers one nearest row for each thing to do',()=>{
  const list=activityList(world,home)
  assert.deepEqual(list.map(a=>a.icon),['beer','swing','burger','fish','domino','bars'])
  const nearest=(all:readonly {p:Point}[])=>Math.min(...all.map(a=>distance(a.p,home)))
  for(const icon of ['domino','bars'])
    assert.equal(distance(list.find(a=>a.icon===icon)!.p,home),nearest(whole.filter(a=>a.icon===icon)),icon)
  // Nothing in the fields: the known places remain.
  assert.equal(activityList(world,[60000,60000]).length,4)
})

test('the minimap points out at most two, only within its reach',()=>{
  const near=nearbyActivities(world,home,100)
  assert.ok(near.length>0&&near.length<=2)
  assert.ok(near.every(a=>distance(a.p,home)<100))
  assert.deepEqual(nearbyActivities(world,[60000,60000],100),[])
})
