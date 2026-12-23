import {yardMarks} from '../src/yardWear.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {RoadContact} from '../src/roadContact.ts'
import {Player} from '../src/motion.ts'
import type {Cell,Edge,World} from '../src/geography.ts'

const plates:Edge={r:{id:-1,type:'residential',w:6,surface:'concrete:plates',p:[[0,0],[30,0]]},
  a:[0,0],b:[30,0],start:0,len:30,total:30}

test('slab joints use distance along the mapped road in either direction',()=>{
  const c=new RoadContact()
  c.update(plates,true,undefined,1,0,4,0)
  assert.equal(c.surface,'plates')
  assert.equal(c.joints,2)
  c.update(plates,true,undefined,5,0,0,2)
  assert.equal(c.joints,2)
  c.update(plates,true,undefined,5,2,-4,0)
  assert.equal(c.joints,4)
  assert.equal(c.distance,10)
  c.update(undefined,false,undefined,400,0,0,0)
  assert.equal(c.surface,'grass')
  assert.equal(c.distance,10)
  c.update(undefined,true,undefined,400,0,0,0)
  assert.equal(c.surface,'asphalt')
})

test('one impulse per tram crossing, excluding parallel travel and elevated decks',()=>{
  const track={...plates,r:{...plates.r,type:'tram'}}
  const c=new RoadContact()
  const cell={edges:[track]} as Cell
  c.update(undefined,false,cell,4,1,0,-1)
  c.update(undefined,false,cell,4,0,0,-1)
  c.update(undefined,false,cell,4,-1,1,0)
  c.update(undefined,false,cell,40,-1,0,2)
  c.update({...plates,r:{...plates.r,bridge:true}},true,cell,4,-1,0,2)
  assert.equal(c.joints,1)
  c.update(undefined,false,cell,4,-1,0,2)
  assert.equal(c.joints,2)
})

test('the player reports only resolved travel and stays silent against a wall',()=>{
  const p=new Player({crossingAt:()=>undefined,street:()=>({edge:plates,d:0}),ground:()=>0,wall:()=>false,wet:()=>false} as unknown as World)
  p.drive=true;p.x=2.3;p.yaw=Math.PI/2;p.speed=11
  p.tick(.01,0,0,false,false,false)
  assert.equal(p.roadContact.joints,1)
  assert.equal(p.roadContact.distance,p.x-2.3)
  p.obstacle=()=>true
  const d=p.roadContact.distance
  for(let n=0;n<100;n++)p.tick(.01,1,0,false,false,false)
  assert.equal(p.roadContact.distance,d)
  assert.equal(p.roadContact.joints,1)
})

test('a tyre drops once at the broken core, then the next slab kicks up',()=>{
  const lane:Edge={...plates,len:200,total:200,b:[200,0],r:{...plates.r,p:[[0,0],[200,0]],id:529213725,type:'service',surface:'asphalt',w:3.8}}
  const {x,z}=yardMarks(lane.r).find(m=>m.rim.length)!
  const c=new RoadContact()
  for(let i=-4;i<=4;i++)c.update(lane,true,undefined,x+i*.25,z+.77,.25,0,Math.PI/2)
  assert.equal(c.joints,1)
  assert.ok(c.kick<0)
  c.update(plates,true,undefined,2,0,1,0)
  assert.equal(c.joints,2)
  assert.equal(c.kick,1)
})
