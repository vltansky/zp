import assert from 'node:assert/strict'
import test from 'node:test'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'

const {AerialCity,Waterway,Airspace}=await importSource(`
  export {AerialCity} from './src/aerialCity.ts'
  export {Waterway} from './src/waterway.ts'
  export {Airspace} from './src/flight.ts'
`)
const {world}=packedWorld

test('an explicit flat tag wins over inferred ridges across both city extracts',()=>{
  for(const {world} of [packedWorld,surveyWorld]){
    const flat=world.city.buildings.filter(b=>b.roof==='flat')
    assert.ok(flat.length)
    assert.deepEqual(flat.filter(b=>roofTop(world,b).pitched).map(b=>b.id),[])
  }
})

test('aerial shop roofs stop at the street eaves on either side of the large-building cutoff',()=>{
  for(const id of [99145185,293589176]){
    const b=world.city.buildings.find(b=>b.id===id)!
    const cell=world.near(...b.p[0])
    const layer=new AerialCity({city:world.city,height:world.height,
      cells:new Map([[0,{i:cell.i,j:cell.j,buildings:[b]}]])})
    try{
      layer.load(Infinity)
      const p=layer.group.children[0].geometry.attributes.position
      // The aerial chunk packs vertex coordinates in 5 cm units.
      const high=Math.max(...Array.from({length:p.count},(_,i)=>p.getY(i)*.05))
      const roof=roofTop(world,b)
      assert.ok(Math.abs(high-roof.eaves)<.026,String(id))
      assert.equal(roofDeck(b,roof),roof.eaves)
      assert.ok(roofTop(world,{...b,roof:'gabled'}).pitched)
    }finally{layer.dispose()}
  }
})

test('the rooftop structures at Rekordnyi still block flight above its flat slab',()=>{
  const air=new Airspace(new Waterway(world))
  const b=world.city.buildings.find(b=>b.id===381309074)!
  const roof=roofTop(world,b)
  assert.equal(roofDeck(b,roof),undefined)
  assert.ok(roof.top-roof.eaves>=3.19)
  const [x,z]=b.p.reduce(([x,z],[u,v])=>[x+u/b.p.length,z+v/b.p.length],[0,0])
  assert.ok(air.probe(x,roof.eaves+2.6,z,.3).blocked)
  assert.deepEqual(air.probe(x,roof.top,z,.3),{floor:roof.top,blocked:false})
})
