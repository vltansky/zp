import assert from 'node:assert/strict'
import test from 'node:test'
import {drawFuelForecourt} from '../src/fuelForecourt.ts'
import {roofTop} from '../src/roofTops.ts'
import {inArea} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import type {Point} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld
const {city}=world
const driver=new Player(world)

function pass(points:Point[],paved=true){
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[a,b]=points[i],steps=Math.ceil(Math.hypot(x-a,z-b)*5)
    const yaw=Math.atan2(a-x,z-b)
    for(let j=0;j<=steps;j++){
      const u=x+(a-x)*j/steps,v=z+(b-z)*j/steps
      assert.ok(driver.free(u,v,true,yaw),'blocked at '+[u,v])
      if(paved)assert.ok(world.near(u,v).areas.some(r=>r.use==='forecourt'&&inArea(u,v,r)),'unpaved at '+[u,v])
    }
  }
}

function roof(id:number,count:number){
  const details=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.id==='fuel/'+id)
  assert.equal(details.length,1)
  const fuel=details[0].fuel!
  assert.equal(fuel.fixtures.filter(d=>d.kind==='pump').length,count)
  for(const o of fuel.fixtures)assert.ok(world.wall(...o.p,.32))
  return fuel
}

test('Reliefna keeps both sides of all four islands open in the former solid footprint',()=>{
  assert.ok(!city.buildings.some(b=>b.id===339739541))
  const {p:[x,z],angle,width,depth}=roof(339739541,4),c=Math.cos(angle),s=Math.sin(angle)
  const at=(a:number,d:number):Point=>[x+c*a-s*d,z+s*a+c*d]
  for(const v of [1,depth-1])pass([at(-3,v),at(width+3,v)])
})

test('Yuvileinyi keeps the cashier solid, the door accessible and the entire lane driveable',()=>{
  const id=379714256
  const station=city.buildings.find(b=>b.id===id)!
  assert.equal(station.p.length,4)
  assert.equal(roof(id,3).fixtures.filter(o=>o.kind==='pylon').length,1)
  const [x,z]=station.p[2],[a,b]=station.p[1],w=Math.hypot(x-a,z-b)
  for(let d=-1;d<9;d+=.25){
    if(Math.abs(d)<.35)continue
    assert.equal(world.wall((x+a)/2-(b-z)*d/w,(z+b)/2+(a-x)*d/w,.32),d<0)
  }
  const entry=city.roads.find(r=>r.id===759537783)!,exit=city.roads.find(r=>r.id===304076262)!
  pass([...entry.p,...exit.p.slice(1)],false)
  pass([...entry.p.slice(1),...exit.p.slice(1,4)])
})

test('the overhead link meets the cashier roof at all three distances',()=>{
  const fuel=roof(379714256,3),shop=city.buildings.find(b=>b.id===379714256)!
  const eaves=roofTop(world,shop).eaves
  for(const lod of [0,1,2]){
    const blocks:number[][]=[]
    drawFuelForecourt({
      block:(...b:number[])=>blocks.push(b),rod(){},shadow(){}
    } as unknown as Parameters<typeof drawFuelForecourt>[0],fuel,world.height,lod)
    const spans=blocks.filter(b=>b[3]===fuel.link!.length)
    assert.ok(spans.length)
    const under=Math.min(...spans.map(b=>b[1]-b[4]/2))
    assert.ok(under<=eaves&&under>=eaves-.8)
    assert.ok(spans.every(([x,,z])=>under-world.height(x,z)>3.2))
  }
})
