import assert from 'node:assert/strict'
import test from 'node:test'
import {Player} from '../src/motion.ts'
import {college,shafts,setback,stair} from '../src/places/entrances/hydroCollege.ts'
import type {Point} from '../src/types.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'

test('the six college columns block movement, the centre bay leads up to the hall',()=>{
  const {world:w}=packedWorld,entry=w.approaches.find(a=>a.buildingId===college)!
  const {x,z,u,v}=entry
  assert.equal(w.city.buildings.find(b=>b.id===college)!.number,'10')
  assert.ok(Math.hypot(x+4269.8,z+1725.4)<.2&&u>.96)
  const b=w.city.buildings.find(b=>b.id===college)!,top=roofTop(w,b)
  assert.equal(roofDeck(b,top),undefined)
  assert.ok(top.top>entry.floor+26.6)
  assert.deepEqual(entry.steps,stair)
  assert.equal(shafts.length,6)
  const at=(s:number,d:number):Point=>[x+u*s-v*d,z+v*s+u*d]
  for(const offset of shafts)assert.ok(w.wall(...at(offset,setback),.32))
  for(const offset of [-8.6,-4.3,0,4.3,8.6])assert.ok(!w.wall(...at(offset,setback),.32))
  const player=new Player(w)
  player.place({...w.city.places[0],p:at(0,14),target:[x,z]})
  for(let i=0;i<490;i++)player.tick(1/60,1,0,false,false,false)
  assert.ok(Math.hypot(player.x-x,player.z-z)<.75)
  assert.ok(Math.abs(player.y-entry.floor)<.04)
  for(let i=0;i<330;i++)player.tick(1/60,-1,0,false,false,false)
  assert.ok(Math.hypot(player.x-x,player.z-z)>6.3)
  assert.ok(Math.abs(player.y-w.ground(player.x,player.z))<.04)
})

test('the tower stays over the south end of the west wing in every LOD',async()=>{
  const {importSource}=await import('./mount.mjs')
  const {buildingHooks,batches}=await importSource(`
    export {buildingHooks} from './src/places/registry.ts'
    export {batches} from './src/masonry.ts'`,{name:'qa-hydro-college'})
  const {world:w}=packedWorld,building=w.city.buildings.find(b=>b.id===college)!
  const top=roofTop(w,building).top
  for(const lod of [0,1,2]){
    const b=batches(),roofs:number[]=[]
    const cap=(_:unknown,ring:Point[],h:number)=>{assert.ok(ring.length>=8);roofs.push(h)}
    assert.ok(buildingHooks.get(college).shell({building,b,bottom:65,elevation:w.height,lod,cap}))
    assert.equal(roofs.length,2)
    assert.ok(b.glass.positions.length>0)
    const points=b.plain.positions
    let count=0
    for(let i=0;i<points.length;i+=3){
      const y=points[i+1]
      if(y<92)continue
      assert.ok(y<top&&Math.hypot(points[i]+4317,points[i+2]+1745)<6)
      count++
    }
    assert.ok(count>0)
  }
})
