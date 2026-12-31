import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {boundary,clinic,withVodolikarnia} from '../src/places/scenery/vodolikarniaPlan.ts'

const {city,world}=packedWorld

test('the ZTMK clinic reuses the single surveyed roof without changing its source',()=>{
  const found=world.city.buildings.filter(b=>b.id===clinic)
  assert.equal(found.length,1)
  const [b]=found
  assert.equal(b.type,'clinic')
  assert.equal(b.abandoned,true)
  assert.equal(b.levels,2)
  assert.equal(b.roof,'hipped')
  assert.deepEqual(b.p.slice().reverse(),city.buildings.find(b=>b.id===clinic)?.p)
  assert.equal(withVodolikarnia(world.city),world.city)
})

test('the south portico and rear stairwell are solid, the enclosure admits the east drive',()=>{
  const b=world.city.buildings.find(b=>b.id===clinic)!
  for(const [i,d] of [[0,3.36],[2,1.5]]){
    const [x,z]=b.p[i+1],[u,v]=b.p[i],w=Math.hypot(x-u,z-v)
    const blocked=(q:number)=>world.wall((x+u)/2-q*(v-z)/w,(z+v)/2+q*(u-x)/w,.25)
    assert.ok(blocked(d-.2))
    assert.ok(!blocked(d+.75))
  }
  for(let i=1;i<boundary.length;i++){
    const [x,z]=boundary[i],[u,v]=boundary[i-1]
    assert.ok(world.wall((x+u)/2,(z+v)/2,.25))
  }
  for(let x=4884;x<=4909;x++)assert.ok(!world.wall(x,-3258,.32))
})

test('five portico treads rise to a walkable landing outside the boarded door',()=>{
  const {p}=world.city.buildings.find(b=>b.id===clinic)!
  const [x,z]=p[1],[u,v]=p[0],w=Math.hypot(x-u,z-v)
  const at=(q:number):[number,number]=>[(x+u)/2-q*(v-z)/w,(z+v)/2+q*(u-x)/w]
  const heights=[3.95,4.21,4.55,4.89,5.23,5.57].map(d=>world.ground(...at(d)))
  for(let i=1;i<heights.length;i++)assert.ok(Math.abs(heights[i-1]-heights[i]-.15)<.03)
  for(let d=3.76;d<=10;d+=.12)assert.ok(!world.wall(...at(d),.32))
  assert.ok(Math.abs(heights.at(-1)!-world.height(...at(5.74)))<.03)
})
