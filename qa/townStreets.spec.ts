import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bustle} from '../src/bustle.ts'
import {World,distance,inArea,nearest} from '../src/geography.ts'
import {kerbTrees} from '../src/kerbTrees.ts'
import {withTownSquares} from '../src/places/towns/squares.ts'
import {townPlaces} from '../src/towns.ts'
import {plantTown} from '../src/townPlanting.ts'
import {roadsideLights} from '../src/tramSupports.ts'
import type {City,Point,Road} from '../src/types.ts'
import {joinStreet} from '../townMap.mjs'
import spec from '../data/towns/towns.json' with {type:'json'}

const ids=Object.keys(spec) as (keyof typeof spec)[]
const load=(path:string)=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'))
const maps=new Map(ids.map(id=>[id,joinStreet(load(`../data/towns/${id}.json`),load(`../data/towns/street/${id}.json`)) as City]))

test('every signal and trolleybus wire of a town belongs to a street on its map',()=>{
  for(const id of ids){
    const {signals,trolley}=load(`../data/towns/street/${id}.json`),map=maps.get(id)!
    const roads=new Map(map.roads.map(r=>[r.id,r]))
    assert.ok(signals.length>20,`${id} has ${signals.length} signals`)
    for(const s of signals)for(const [way] of s.ways)assert.ok(roads.has(way),`${id} signal on ${way}`)
    for(const way of trolley)assert.ok(roads.get(way)?.trolley,`${id} wire over ${way}`)
  }
})

test('kerb trees repeat and stand clear of roads, crossings and walls',()=>{
  for(const [id,map] of maps){
    const rows=kerbTrees(map),stems=rows.flatMap(r=>r.stems)
    assert.deepEqual(kerbTrees(map),rows,id)
    assert.ok(stems.length>20000,`${id} has only ${stems.length} kerb trees`)
    const world=new World({...map,trees:undefined})
    let blocked=0,checked=0
    for(let n=0;n<stems.length;n+=7){
      const [x,z]=stems[n],c=world.near(x,z),at:Point=[x,z]
      for(const e of c.edges)if(!e.r.footway)
        assert.ok(distance(at,nearest(x,z,e.a,e.b))>e.r.w/2+.5,`${id} ${x},${z} on ${e.r.id}`)
      for(const i of c.items)if(i.type==='crossing')assert.ok(distance(i.p,at)>7.9,`${id} ${x},${z} at a crossing`)
      checked++
      if(world.wall(x,z,.1))blocked++
    }
    // Campus fences follow from the map later than the rows do.
    assert.ok(blocked<checked*.002,`${id} ${blocked} of ${checked} in walls`)
  }
})

test('kerb trees leave paved squares open',()=>{
  for(const [id,own] of maps){
    const city={...own,town:id},squares=withTownSquares(city).areas.filter(a=>a.type==='pedestrian'||a.type==='square')
    const inside=plantTown(city).rows!.flatMap(r=>r.stems).filter(([x,z])=>squares.some(a=>inArea(x,z,a)))
    assert.deepEqual(inside,[],id)
  }
})

test('a slanting landmark street keeps a strip open, not the quarters beside it',()=>{
  const map=maps.get('mykolaiv')!,[x,z]=map.places[0].p
  const line:Point[]=[[x,z],[x+900,z+900]]
  const stems=(margin?:number)=>plantTown(map,margin?[{p:line,margin}]:[]).rows!.flatMap(r=>r.stems)
  const off=([u,v]:readonly number[])=>Math.abs(u-x-(v-z))*Math.SQRT1_2
  const inBox=([u,v]:readonly number[])=>u>x&&u<x+900&&v>z&&v<z+900
  const kept=stems(30).filter(inBox)
  assert.ok(kept.every(s=>off(s)>=29.9))
  assert.ok(kept.length>.8*stems().filter(s=>inBox(s)&&off(s)>30).length)
})

test('only a wide two-way town street is lit from both kerbs',()=>{
  const lit=(r:Partial<Road>)=>[...roadsideLights({a:[0,0],b:[390,0],r:{id:1,type:'primary',w:12,p:[[0,0],[390,0]],...r} as Road,start:0,len:390,total:390} as never)]
  const sides=(r:Partial<Road>)=>new Set(lit(r).map(l=>Math.sign(l.z))).size
  assert.equal(sides({}),1)
  assert.equal(sides({bothLit:true}),2)
  const world=World.precompute(maps.get('kherson')!).world
  for(const r of world.city.roads)if(r.bothLit)assert.ok(r.w>=8&&!r.oneway,`${r.id}`)
  assert.ok(world.city.roads.some(r=>r.bothLit))
})

test('people fill the centre and the station of a town, not its edge',()=>{
  for(const [id,map] of maps){
    const world=new World(map),{centre,station}=townPlaces(id)
    assert.ok(bustle(world,...centre)>=.8,id+' centre')
    assert.ok(bustle(world,...station)>=.7,id+' station')
    assert.equal(bustle(world,map.bounds[2]-50,map.bounds[3]-50),0,id+' edge')
  }
})
