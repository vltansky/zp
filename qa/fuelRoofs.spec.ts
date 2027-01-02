import assert from 'node:assert/strict'
import test from 'node:test'
import {drawFuelForecourt} from '../src/fuelForecourt.ts'
import {roofTop} from '../src/roofTops.ts'
import {peremohyGrade} from '../src/places/terrain/peremohyApron.ts'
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

for(const [id,count] of [[379714256,3],[355160902,4],[162942168,2]])test('the overhead link meets the cashier roof '+id+' at all three distances',()=>{
  const fuel=roof(id,count),shop=city.buildings.find(b=>b.id===id)!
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

test('Peremohy 90 keeps the separate cashier, both service drives and the shop approach',()=>{
  const id=354789836,shop=city.buildings.find(b=>b.id===354789950)!
  assert.equal(shop.levels,1)
  assert.ok(world.wall(3053,1314,.3))
  assert.ok(!city.buildings.some(b=>b.id===id))
  const canopy=roof(id,6)
  const [x,z]=shop.p[0],[a,b]=shop.p[3]
  for(let i=.5;i<11;i+=.25)assert.ok(!world.wall((x+a)/2,(z+b)/2+i,.32))
  const grades=canopy.fixtures.map(({p})=>world.height(...p))
  assert.ok(Math.max(...grades)-Math.min(...grades)<1)
  for(const way of [1366610436,354805319]){
    const path=city.roads.find(r=>r.id===way)!.p
    pass(way===1366610436?path:path.slice(0,3),way===1366610436)
    for(let j=1;j<path.length;j++){
      const [x,z]=path[j-1],[a,b]=path[j],w=Math.hypot(x-a,z-b)
      const h=(d:number)=>world.height(x+(a-x)*d/w,z+(b-z)*d/w)
      for(let d=.25;d<w;d+=.25){
        if(x+(a-x)*d/w>3100)break
        assert.ok(Math.abs(h(d)-h(d-.25))/.25<.14,'steep vehicle approach '+way+' near '+d)
      }
    }
  }
})

test('Peremohy apron correction fades at the pavement and before neighbouring roofs',()=>{
  const delta=peremohyGrade(city,(x,z)=>53-.16*(x-3036)-.06*(z-1336))
  assert.ok(delta(3066,1340)>3)
  for(let z=1280;z<=1404;z++){
    assert.equal(delta(3036,z),0)
    assert.equal(delta(3100,z),0)
    assert.ok(Math.abs(world.height(3036,z)-world.height(3036,z+1))<.1)
  }
  for(let x=3036;x<=3100;x++){
    assert.equal(delta(x,1280),0)
    assert.equal(delta(x,1404),0)
  }
  for(const id of [881569345,93000013535,93000045129]){
    const b=city.buildings.find(b=>b.id===id)!
    for(const p of b.p)assert.equal(delta(...p),0)
  }
  assert.equal(peremohyGrade({...city,details:[]},()=>0)(3066,1340),0)
})

for(const [id,count] of [[113418402,2],[113418405,3]])test('Pivdennyi canopy '+id+' rests on the cashier at every distance',()=>{
  const fuel=roof(id,count),shop=city.buildings.find(b=>b.id===id)!
  const {eaves}=roofTop(world,shop)
  for(const lod of [0,1,2]){
    let under=Infinity
    drawFuelForecourt({
      block(_x:number,y:number,_z:number,w:number,h:number,d:number){
        if(w===fuel.width&&d===fuel.depth)under=Math.min(under,y-h/2)
      },shadow(){}
    } as unknown as Parameters<typeof drawFuelForecourt>[0],fuel,world.height,lod)
    assert.ok(under<=eaves&&under>=eaves-.6,'roof '+under+' and eaves '+eaves)
    for(const f of fuel.fixtures)assert.ok(under-world.height(...f.p)>3.5)
  }
})

test('Kontynent keeps a low cashier, both lanes under the roof and a board by the road',()=>{
  const id=434876760,shop=city.buildings.find(b=>b.id===id)!
  assert.equal(shop.levels,1)
  const {p:[x,z],angle,width,depth,fixtures}=roof(id,4),c=Math.cos(angle),s=Math.sin(angle)
  const at=(a:number,d:number):Point=>[x+c*a-s*d,z+s*a+c*d]
  assert.equal(fixtures.filter(o=>o.kind==='pylon').length,1)
  assert.ok(world.wall(...at(width/2,depth-4),.32))
  pass([at(width/2,-6),at(width/2,14)])
  pass([at(-7,9),at(width+7,9)])
})

test('OKKO on Khortytske shose opens the drive between the pumps and the cashier',()=>{
  const id=1366551504,shop=city.buildings.find(b=>b.id===id)!
  assert.equal(shop.levels,1)
  assert.equal(shop.name,'ОККО')
  const {p:[x,z],angle,width,depth}=roof(id,3),c=Math.cos(angle),s=Math.sin(angle)
  const at=(a:number,d:number):Point=>[x+c*a-s*d,z+s*a+c*d]
  assert.ok(world.wall(...at(12,27),.32))
  for(const v of [1.5,depth-1.5,17])pass([at(-2,v),at(width+2,v)])
  // The mapped service lane passes below the steel arch.
  const lane=city.roads.find(r=>r.id===988234668)!
  const i=lane.p.findIndex(([a])=>a===-6674.73)
  pass(lane.p.slice(i,i+3),false)
})
