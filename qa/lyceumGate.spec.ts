import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {Blocker} from '../src/street.ts'
import {lyceumGate} from '../src/lyceumGate.ts'

import {lyceumPoint,lyceumTrees,lyceumVerge,onLyceumWalk} from '../src/lyceumCourt.ts'

function view(near:boolean){
  const boxes:{u:number,d:number,w:number,h:number,y:number}[]=[],blocks:Blocker[]=[]
  const block=(x:number,y:number,z:number,w:number,h:number)=>{
    boxes.push({u:(x-10.35)*.624-(z+108.17)*.781,d:(x-10.35)*.781+(z+108.17)*.624,w,h,y})
  }
  const rods:number[][]=[]
  lyceumGate({height:()=>0},{block,rod:(...args)=>{rods.push(args.slice(0,8) as number[])}},blocks,near)
  return {boxes,blocks,rods}
}

test('the school gate has brick piers and both sides of the corrugated leaves are folded',()=>{
  const {boxes,blocks,rods}=view(true)
  for(const sign of [-1,1]){
    const ribs=boxes.filter(b=>b.h>1.18&&b.w<.04&&b.d*sign>.021)
    assert.ok(ribs.length>=32,sign+' '+ribs.length)
    const courses=boxes.filter(b=>Math.abs(b.u-2.35*sign)<.22&&b.h<.099&&b.y>.37&&b.y<2.02)
    assert.ok(new Set(courses.map(b=>b.y)).size>=15)
  }
  assert.equal(rods.length,64)
  const far=view(false)
  assert.deepEqual(far.blocks,blocks)
  assert.equal(far.rods.length,rods.length)
  for(let i=-25;i<=25;i++){
    const x=10.35+.624*i/10,z=-108.17-.781*i/10
    assert.ok(blocks.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+.32))
  }
})

test('the planted rail stays between the doorways and every trunk clears the hard surface',()=>{
  const blocks:Blocker[]=[]
  lyceumVerge({height:()=>0},{rod(){}},blocks)
  for(const [x,z,r] of blocks){
    assert.ok(x>r&&z< -r)
    for(const u of [4.3,54.526]){
      const [a,b]=lyceumPoint(u,3.4)
      assert.ok(Math.hypot(x-a,z-b)>2.7+r)
    }
  }
  for(const [u,d] of lyceumTrees){
    const [x,z]=lyceumPoint(u,d)
    assert.ok(!onLyceumWalk(x,z))
    assert.ok(blocks.every(([a,b,r])=>Math.hypot(a-x,z-b)>.59+r))
  }
})
