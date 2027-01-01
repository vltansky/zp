import test from 'node:test'
import assert from 'node:assert/strict'
import {importSource} from './mount.mjs'

type Lift=(u:number,d:number,y?:number)=>number
const {drawn}=await importSource(`
  import {batches,Face} from './src/masonry.ts'
  import {entry} from './src/fittings.ts'
  import {collectSlabs,doorstep,drawnDoors,settleSlabs} from './src/doorsteps.ts'
  export function drawn(draw){
    const doors=[],b=batches(undefined,doors),f=new Face([10,20],[22,29],b)
    collectSlabs(b);draw(f,entry);settleSlabs(b,doors)
    return {doors,lift(u,d,y=3){
      drawnDoors.lists=()=>[doors]
      return doorstep(f.x+u*f.u-d*f.v,f.z+u*f.v+d*f.u,y)
    }}
  }`) as {drawn:(draw:(f:any,entry:any)=>void)=>{doors:{steps?:unknown[]}[];lift:Lift}}

test('people stand on the slab drawn before a door, not in it',()=>{
  const {doors,lift}=drawn((f,entry)=>entry(f,6,3,1.6,4,undefined,true))
  assert.equal(doors.length,1)
  assert.ok(doors[0].steps?.length)
  for(const d of [.3,.6,.9])assert.ok(Math.abs(lift(6,d)-.13)<1e-6,`${d} ${lift(6,d)}`)
  assert.ok(Math.abs(lift(6.9,.6)-.13)<1e-6)
  assert.equal(lift(6,1.4),0)
  assert.equal(lift(8,.6),0)
  // Ground that already rises with the steps is not raised again.
  assert.equal(lift(6,.6,3.13),0)
  // Somebody on a balcony above or in a cellar below keeps the floor.
  assert.equal(lift(6,.6,6),0)
  assert.equal(lift(6,.6,1),0)
})

test('the way up is gradual and steps lie only before doors',()=>{
  const {lift}=drawn((f,entry)=>{entry(f,6,3,1.6,4,undefined,true);f.box(1.5,2.6,2,.6,.9,.9,0xffffff)})
  let last=0
  for(let d=1.5;d>.5;d-=.02){const h=lift(6,d);assert.ok(h>=last&&h-last<.02);last=h}
  assert.equal(lift(1.5,.5),0)
  assert.equal(lift(6,-1),0)
})
