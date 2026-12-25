import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {inArea,World} from '../src/geography.ts'
import {bed,silpoId,stairDepth,stairLength,stairPoint} from '../src/kyiashkaPlaza.ts'
import {silpoDoors} from '../src/places/entrances/silpoKyiashka.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const shop=world.city.buildings.find(b=>b.id===silpoId)!
const [,,ne,se]=shop.p,length=Math.hypot(se[0]-ne[0],se[1]-ne[1])
const u=(ne[0]-se[0])/length,v=(ne[1]-se[1])/length
const front=(along:number,out:number):Point=>[se[0]+u*along-v*out,se[1]+v*along+u*out]

test('the flights climb from the crossing to the plaza one riser at a time',()=>{
  for(let along=2;along<stairLength-1;along+=2){
    let last=world.ground(...stairPoint(along,stairDepth+.6))
    const foot=last
    for(let out=stairDepth+.5;out>-6;out-=.1){
      const p=stairPoint(along,out),y=world.ground(...p)
      assert.ok(Math.abs(y-last)<.2,`step of ${y-last} at ${along}, ${out}`)
      assert.equal(world.wall(...p,.3),false,`blocked at ${along}, ${out}`)
      last=y
    }
    assert.ok(last-foot>.55&&last-foot<1.5,`rise ${last-foot} at ${along}`)
  }
})

test('both plaza doors open to the asphalt and the walk from the stairs is clear',()=>{
  for(const door of silpoDoors){
    const at=length*door.center
    assert.equal(world.approaches.filter(a=>a.buildingId===silpoId).length,silpoDoors.length)
    let last=world.ground(...front(at,9))
    for(let out=9;out>.5;out-=.1){
      const p=front(at,out),y=world.ground(...p)
      assert.equal(world.wall(...p,.3),false,String(p))
      assert.ok(Math.abs(y-last)<.2,String(p))
      last=y
    }
  }
  // Reporter's position in #183 and the bed they faced.
  assert.equal(world.wall(-2917,-2211,.32),false)
  assert.ok(world.city.areas.some(a=>a.surface==='asphalt'&&inArea(-2917,-2211,a)))
  assert.ok(!world.city.areas.some(a=>a.surface==='asphalt'&&inArea(...bed.p,a)))
})

test('every authored car stands on its lot, clear of the wall and of its neighbours',()=>{
  for(const id of [-silpoId,-silpoId-1]){
    const lot=world.city.areas.find(a=>a.id===id)!
    const cars=lot.parking!.cars
    for(const [i,[x,z]] of cars.entries()){
      assert.ok(inArea(x,z,lot),`${id} car ${i}`)
      assert.ok(world.near(x,z).parked.some(c=>c.x===x&&c.z===z),`${id} car ${i} dropped`)
      for(const [a,b] of cars.slice(i+1))assert.ok(Math.hypot(a-x,b-z)>2.6)
    }
  }
})
