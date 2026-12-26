import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World, distance, inArea, isDrive, nearest} from '../src/geography.ts'
import type {City, Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const places=new Map(city.places.map(p=>[p.id,p]))
const buildings=new Map(city.buildings.map(b=>[b.id,b]))

test('home is the mapped three-storey building on the former Pravdy street',()=>{
  const home=city.places[0]
  assert.equal(home.id,'home')
  assert.equal(home.way,138150860)
  const block=buildings.get(home.way)!
  assert.equal(block.number,'6')
  assert.equal(block.levels,3)
  assert.ok(block.p.length>=6)
  assert.equal(world.street(...home.p,true,true).edge?.r.name,'вулиця Леоніда Жаботинського')
  assert.ok(world.wall(...home.target,0))
})

test('the map destinations have dry spawn points, a forward view and a finite ground elevation',()=>{
  const ids=['home','alef','zieit','damba','april','bulvar','balka','college','station','island','circus','festival','metalurh','city-hall','dovzhenko',
    'rainbow','dk','prince','steel','industry','plane','bucket','cross','slavutych']
  assert.deepEqual(new Set(places.keys()),new Set(ids))
  assert.equal(city.places.length,ids.length)
  for(const {id,p,target} of places.values()){
    assert.ok(distance(p,target)>3,id)
    assert.ok(Number.isFinite(world.ground(...p)),id)
    assert.ok(!world.wall(...p,1.3),id)
    assert.ok(!world.wet(...p),id)
  }
})

test('the geographic anchors required by the custom models are present',()=>{
  const focus=new Map([['alef',47497166],['zieit',475839945],['station',156580012],
    ['college',5674898],['island',426011451]])
  for(const [id,way] of focus){
    const {target,way:ref}=places.get(id)!
    assert.equal(ref,way)
    const outline=buildings.get(way)!.p
    assert.ok(outline.some((v,i)=>distance(target,nearest(...target,v,outline[(i+1)%outline.length]))<5),id)
  }
  assert.equal(buildings.get(5674898)?.levels,3)
  assert.equal(buildings.get(5674899)?.levels,2)
  const clock=city.items.find(i=>i.type==='clock')
  assert.ok(clock)
  assert.ok(distance(clock.p,places.get('bulvar')!.target)<.2)
  const wall=city.areas.find(a=>a.type==='palisade')
  assert.ok(wall && inArea(...places.get('island')!.target,wall))
  for(const id of [532082992,532082993,1087072858,163559970])assert.ok(buildings.has(id))
})

test('height field spans the entire map and both Dnipro channels have water',()=>{
  const {x,z,h,nx,nz,step}=city.terrain
  const [minX,minZ,maxX,maxZ]=city.bounds
  assert.equal(h.length,nx*nz)
  assert.ok(h.every(Number.isFinite))
  assert.ok(x<=minX && z<=minZ && x+(nx-1)*step>=maxX && z+(nz-1)*step>=maxZ)
  assert.ok(world.wet(-1000,-2950))
  assert.ok(world.wet(-1910,560))
  assert.ok(world.wet(-2700,3300))
  assert.ok(!world.wet(-2844,51))
  assert.ok(world.height(-1000,-2950)>world.height(-1910,560)+20)
  const span:Point=[-1911.61,517.18]
  assert.ok(!world.wet(...span))
  assert.ok(world.ground(...span)>world.height(...span)+3)
})

test('sampled avenue and home street centrelines are clear of footprint and water collisions',()=>{
  // Probe the physical map independent of streamed trees and furniture.
  // This checks the data crop, while browser tests cover runtime collisions.
  const names=new Set(['вулиця Леоніда Жаботинського','вулиця Героїв Крут','Соборний проспект',
    'Вознесенівський узвіз','Привокзальна площа','I міст Преображенського'])
  const seen=new Set<string>()
  for(const r of city.roads){
    if(!isDrive(r)||!r.name||!names.has(r.name))continue
    seen.add(r.name)
    for(let i=1;i<r.p.length;i++){
      const a=r.p[i-1],b=r.p[i]
      const n=Math.max(1,Math.ceil(distance(a,b)/4))
      for(let j=0;j<=n;j++){
        const x=a[0]+(b[0]-a[0])*j/n,z=a[1]+(b[1]-a[1])*j/n
        assert.ok(!world.wall(x,z,.95)&&!world.wet(x,z),r.name+' '+r.id+' at '+[x,z])
      }
    }
  }
  assert.deepEqual(seen,names)
})

test('avenue and Dnipro bridge approaches join continuously at driving speed',()=>{
  const corridors=new Set(['вулиця Леоніда Жаботинського','вулиця Героїв Крут','Соборний проспект',
    'Вознесенівський узвіз','Привокзальна площа','I міст Преображенського'])
  // At 43.2 km/h each 60 Hz tick advances 20 cm. A large jump at that
  // interval means a wheel has snapped from a deck to a different surface.
  let worst=0,road=0
  for(const r of city.roads){
    if(!r.name||!corridors.has(r.name)||!isDrive(r))continue
    let y=world.ground(...r.p[0])
    for(let i=1;i<r.p.length;i++){
      const [a,b]=r.p[i-1],[c,d]=r.p[i],n=Math.ceil(Math.hypot(c-a,d-b)*5)
      for(let j=1;j<=n;j++){
        const h=world.ground(a+(c-a)*j/n,b+(d-b)*j/n)
        if(Math.abs(h-y)>worst){worst=Math.abs(h-y);road=r.id}
        y=h
      }
    }
  }
  assert.ok(worst<.10,'Discontinuous approach '+road+' rises or drops '+worst+' m per sample')
})

test('map and photo jumps agree on the cascade, palace and six sculpture approaches',()=>{
  const cameras=JSON.parse(readFileSync(new URL('cameras.json',import.meta.url),'utf8'))
  assert.deepEqual(cameras.map((v:{id:string})=>v.id).sort(),world.city.places.map(p=>p.id).sort())
  for(const id of ['rainbow','dk','prince','steel','industry','plane','bucket','cross']){
    const {p,target,way}=places.get(id)!
    const {x,z,yaw,arrival}=cameras.find((v:{id:string})=>v.id===id)
    assert.equal(arrival,true,id)
    assert.deepEqual(p,[x,z],id)
    assert.ok(Math.cos(yaw-Math.atan2(target[0]-x,z-target[1]))>.98,id)
    assert.equal(way,id==='dk'?52501586:undefined,id)
  }
})
