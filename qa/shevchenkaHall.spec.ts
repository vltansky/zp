import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'
import {clockwise} from '../src/storefronts.ts'
import {Player} from '../src/motion.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {hall,stair} from '../src/places/entrances/shevchenkaHall.ts'
import type {Point} from '../src/types.ts'

const {world,city}=packedWorld
const b=city.buildings.find(b=>b.id===hall)!,ring=clockwise(b.p)
const roof=roofTop(world,b)
const [x,z]=ring[1],[a,c]=ring[2],length=Math.hypot(a-x,c-z),u=(a-x)/length,v=(c-z)/length
const at=(out:number,side=0):Point=>[(x+a)/2-v*out+u*side,(z+c)/2+u*out+v*side]

test('the palace faces Chervona and both columns leave a walkable stair',()=>{
  assert.deepEqual(ring[1],b.p[14])
  assert.ok(u>.95)
  const entry=world.approaches.find(s=>s.buildingId===hall)!
  assert.deepEqual(entry.steps,stair)
  for(const side of [-3.1,3.1])assert.ok(world.wall(...at(1,side),.32))
  const p=new Player(world)
  p.place({...city.places[0],p:at(8),target:at(0)})
  for(let i=0;i<300;i++)p.tick(1/60,1,0,false,false,false)
  assert.ok(Math.abs(p.y-entry.floor)<.04)
  for(let i=0;i<270;i++)p.tick(1/60,-1,0,false,false,false)
  assert.ok(Math.hypot(p.x-at(0)[0],p.z-at(0)[1])>5)
})

test('all detail levels retain the pitched portico, two window rows and an unsigned facade',async()=>{
  const {draw}=await importSource(`
    import {place} from './src/places/shevchenkaHall.ts'
    import {batches} from './src/masonry.ts'
    import {cap} from './src/roofline.ts'
    export function draw(ring,lod,y){
      const b=batches(),drawn=place.buildings[0][1].shell({b,ring,bottom:y-1,lod,elevation:()=>y,cap})
      return {drawn,signs:b.sign.positions.length,glass:b.glass.positions.length,
        peak:Math.max(...b.plain.positions.filter((_,i)=>i%3===1)),vertices:Object.values(b).reduce((n,o)=>n+o.positions.length/3,0)}
    }
  `)
  assert.equal(roofDeck(b,roof),undefined)
  for(const lod of [0,1,2]){
    const m=draw(ring,lod,world.height(...at(2.42)))
    assert.ok(m.drawn&&m.glass>500&&m.peak>roof.eaves&&m.peak<roof.top)
    assert.equal(m.signs,0)
    assert.ok(m.vertices<3500)
  }
})
