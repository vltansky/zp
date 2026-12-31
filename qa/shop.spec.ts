import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {packedWorld} from './packedWorld.ts'
import {size} from '../src/geography.ts'
import {missions} from '../src/games/missions.ts'
import {races} from '../src/games/race.ts'
import {menu} from '../src/games/kiosk.ts'
import {buy,left,owns,readPurse,wear} from '../src/pastimes/wallet.ts'
import {coffee,rims,rod} from '../src/pastimes/wares.ts'
import {stalls} from '../src/pastimes/coffee.ts'
import {dress} from '../src/pastimes/ownLook.ts'
import {fitWheel,stockRims,wheelGeometry} from '../src/carWheels.ts'

const store=new Map<string,string>([['zp-games','{"v":1,"best":{"yard-1":{"stars":3,"pay":600,"plays":2}}}'],['zp-racing','{"v":1,"best":{"race-1":{"stars":1,"pay":120,"plays":1}}}']])
Object.assign(globalThis,{localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>void store.set(k,v)}})
test('earned money is spent once and the record of the tasks stays whole',()=>{
  const games=store.get('zp-games')
  assert.equal(left(),720)
  assert.ok(buy('rod',300));assert.equal(left(),420)
  assert.ok(owns('rod'));assert.ok(!buy('rod',300),'a kept thing is bought once')
  assert.ok(buy('coffee',12,false));assert.ok(buy('coffee',12,false));assert.ok(!owns('coffee'))
  assert.ok(!buy('rims-dome',900));assert.equal(left(),396)
  assert.equal(store.get('zp-games'),games)
  assert.deepEqual(JSON.parse(store.get('zp-purse')!),{spent:324,things:['rod']})
})
test('all the tasks pay for the whole shop, at the prices of the kiosk game',()=>{
  const all=[rod,...rims],pay=[...missions,...races].reduce((s,m)=>s+m.pay,0),cost=all.reduce((s,w)=>s+w.price,0)
  assert.equal(new Set(all.map(w=>w.id)).size,all.length)
  assert.ok(cost<=pay&&cost>pay*.25,cost+' of '+pay)
  assert.equal(coffee.price,menu.coffee.price)
})
test('paint is free now, so its price is back in the purse once',()=>{
  const p=readPurse('{"spent":812,"things":["rod","paint-red","paint-black"],"paint":"paint-red"}')
  assert.deepEqual([p.spent,p.things,p.paint],[312,['rod'],'paint-red'])
  assert.deepEqual(readPurse(JSON.stringify(p)),p)
})
test('new wheels stay on the own car and come off again',()=>{
  const car=new T.Group(),hub=new T.Group()
  car.userData.own=true;hub.name='WheelFrontLeft'
  car.add(hub)
  fitWheel(hub,'tavria',new T.Box3(new T.Vector3(-.08,0,-.272),new T.Vector3(.08,.544,.272)))
  const wheel=hub.children[0] as T.Mesh,factory=wheel.geometry
  dress([car]);assert.equal(wheel.geometry,factory)
  wear('wheels','rims-samara');dress([car])
  assert.equal(wheel.geometry,wheelGeometry('samara',.272,.16))
  const other=car.clone()
  stockRims(other);assert.equal((other.children[0].children[0] as T.Mesh).geometry,factory,'other players keep their wheels')
  wear('wheels',undefined);dress([car]);assert.equal(wheel.geometry,factory)
})
test('kiosks with coffee stand in the city, one for each booth that sells it',()=>{
  const w=packedWorld.world,seen=new Set<string>()
  for(const c of w.cells.values())for(const s of stalls(w,(c.i+.5)*size,(c.j+.5)*size,size))seen.add(s.x+','+s.z)
  assert.ok(seen.size>60,String(seen.size))
})
