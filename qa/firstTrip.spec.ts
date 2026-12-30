import test from 'node:test'
import assert from 'node:assert/strict'
import {firstTrip,itinerary} from '../src/firstTrip.ts'
import type {Point} from '../src/types.ts'

const school={label:'school',detail:'',target:[1,2] as Point}
const kiosk:Point=[3,4],terrace:Point=[5,6]

test('custom home is the departure, school and work are visits before lunch',()=>{
  const home={label:'home',detail:'',target:[0,0] as Point}
  const route=itinerary({home,school:{...home,target:[7,8]},work:{...home,target:[9,10]}},kiosk,terrace)
  assert.deepEqual(route.map(s=>s.p),[[7,8],[9,10],kiosk,terrace])
})

test('a road arrival starts the next leg but meals require the right action',()=>{
  const map:{goal:Point|undefined}={goal:undefined}
  const trip=firstTrip(map,()=>{})
  trip.start(itinerary({school},kiosk,terrace))
  assert.equal(map.goal,school.target)
  trip.visit(true,60)
  trip.visit(true,0)
  assert.equal(map.goal,kiosk)
  assert.equal(trip.eat(false),false)
  assert.equal(trip.eat(true),true)
  trip.sip('Уик-энд')
  assert.equal(map.goal,terrace)
  trip.sip('Думка')
  assert.equal(map.goal,undefined)
})

test('walking up advances once and replacing a pin gives control back to the map',()=>{
  const map:{goal:Point|undefined}={goal:undefined}
  const trip=firstTrip(map,()=>{})
  trip.start(itinerary({school},kiosk))
  trip.visit(false,20)
  assert.equal(map.goal,kiosk)
  map.goal=[...kiosk]
  assert.equal(trip.eat(true),false)
  assert.equal(trip.current(),undefined)
})

test('without a chosen school the route never leads to one',()=>{
  assert.deepEqual(itinerary({},kiosk,terrace).map(s=>s.p),[kiosk,terrace])
})
