import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World,distance,inArea} from '../src/geography.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
city.details=JSON.parse(readFileSync(new URL('../data/details.json',import.meta.url),'utf8'))
const world=new World(city)

test('mapped lots by Pravdy, the stadium and the boulevard have parked vehicles',()=>{
  for(const id of [1451573420,1441597770,1441597768,804240755]){
    const lot=city.areas.find(a=>a.parking?.id===id)!
    assert.ok(lot.parking!.cars.some(([x,z])=>world.near(x,z).parked.some(c=>c.x===x&&c.z===z)),String(id))
  }
})
test('collisions live on both sides of a tile boundary with only one draw owner',()=>{
  const cars=new Set([...world.cells.values()].flatMap(cell=>cell.parked))
  assert.ok(cars.size>1000)
  let seams=0
  for(const c of cars){
    assert.ok(world.near(c.x,c.z).areas.some(a=>a.type==='parking'&&inArea(c.x,c.z,a)))
    const center=world.near(c.x,c.z)
    for(const u of [-2,0,2]){
      const x=c.x+u*Math.cos(c.yaw),z=c.z-u*Math.sin(c.yaw)
      assert.ok(world.wall(x,z,.19))
      const page=world.near(x,z)
      if(page!==center){seams++;assert.ok(page.parked.includes(c))}
    }
    assert.equal([...center.parked].filter(p=>distance([p.x,p.z],[c.x,c.z])<.03).length,1)
  }
  assert.ok(seams>10)
})

test('a parked classic still has a visible body when the driving model is unavailable',async()=>{
  const {cars}=await import('../src/vehicle.ts')
  const group=cars([[0,0,0,0,0,.5,0,.74]],false,true)
  const bounds=new (await import('three')).Box3().setFromObject(group)
  assert.ok(bounds.max.x>2&&bounds.min.x< -2)
})

test('Ukraina parking leaves the mapped side door and approach clear',()=>{
  const lot=city.areas.find(a=>a.parking?.id===115537695)!
  const cars=lot.parking!.cars.filter(([x,z])=>world.near(x,z).parked.some(c=>c.x===x&&c.z===z))
  assert.ok(cars.length>0)
  for(const [i,[x,z]] of cars.entries()){
    assert.ok(cars.slice(i+1).every(([u,v])=>Math.hypot(x-u,z-v)>2.65))
  }
  assert.ok(world.wall(1536.44,820.32,.31))
  for(let d=.6;d<8;d+=.2)assert.ok(!world.wall(1536.44-.775*d,820.32-.631*d,.31))
})
