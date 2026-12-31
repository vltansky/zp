import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../src/geography.ts'
import {clear,facing} from '../src/arrivalSpot.ts'
import {homeDestination,homePlace} from '../src/homePosition.ts'
import type {Home} from '../src/homeSave.ts'

const world=new World({
  bounds:[0,0,512,512],terrain:{x:0,z:0,nx:5,nz:5,step:128,h:Array(25).fill(50)},
  buildings:[{id:100,type:'apartments',p:[[100,90],[120,90],[120,110],[100,110]]}],
  roads:[{id:200,type:'residential',oneway:true,p:[[60,70],[170,70]],w:8}],
  areas:[{type:'water',p:[[200,200],[210,200],[210,210],[200,210]]}],
  places:[],items:[],
})
const home:Home={p:[110,100],target:[110,90]}

test('home inside a building resolves to a pavement on foot and a one-way lane by car',()=>{
  const foot=homePlace(world,home,false)!,car=homePlace(world,home,true)!
  assert.ok(foot&&car)
  assert.deepEqual(homeDestination(world,home,true),{place:car,drive:true})
  assert.equal(foot.id,'private-home')
  assert.ok(foot.p[1]>74&&foot.p[1]<90)
  assert.equal(facing(foot.p,foot.target),facing(foot.p,home.p))
  assert.ok(Math.abs(car.p[1]-70)<4)
  assert.ok(car.target[0]>car.p[0])
  assert.ok(clear(world,...car.p,true,facing(car.p,car.target)))
  assert.ok(clear(world,...foot.p,false,facing(foot.p,foot.target)))
  const rerouted=homePlace(world,home,true,(_x,z)=>Math.abs(z-car.p[1])>1)
  assert.ok(rerouted&&Math.abs(rerouted.p[1]-car.p[1])>1)
})

test('a clear yard keeps its chosen position and view, never a car in a roadless field',()=>{
  const yard:Home={p:[430,424],target:[433,428]}
  const foot=homePlace(world,yard,false)!
  assert.deepEqual(foot.p,yard.p)
  assert.ok(Math.abs(facing(foot.p,foot.target)-facing(yard.p,yard.target))<1e-10)
  assert.equal(homePlace(world,yard,true),undefined)
  assert.deepEqual(homeDestination(world,yard,true),{place:foot,drive:false})
})

test('home never spawns on water, off the map or at invalid coordinates',()=>{
  for(const p of [[205,205],[-1,100],[110,513],[NaN,70],[Infinity,88]] as Home['p'][]){
    for(const driving of [true,false])assert.equal(homePlace(world,{...home,p},driving),undefined)
  }
})
