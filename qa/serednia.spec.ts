import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Player} from '../src/motion.ts'
import {withSerednia} from '../src/places/terrain/serednia.ts'
import type {Point} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'

const {world:w}=packedWorld
const road=w.city.roads.find(r=>r.id===850894368)!
const south=w.city.roads.find(r=>r.id===121237904)!
const line=[...road.p,south.p[1]]

test('only the covered reach of Serednia Khortytsia is dry',()=>{
  assert.equal(withSerednia(w.city),w.city)
  // The channel still meets the west mouth. In the east it reappears
  // just past the generated pavement. Probe both sides of both cuts.
  const x=-509.24588,z=6138.91488,dx=-499.31992-x,dz=6141.516492-z
  const length=Math.hypot(dx,dz)
  for(const o of [-1,0,1])for(let i=-40;i<=160;i++){
    const d=i/10,a=x+(dx*d-dz*o)/length,b=z+(dz*d+dx*o)/length
    if(Math.abs(d)<.05||Math.abs(d-length-1.45)<.05)continue
    const wet=d<0||d>length+1.45
    assert.equal(w.wet(a,b),wet,String([a,b]))
    if(wet)assert.ok(Math.abs(w.height(a,b)-14.5)<.001)
  }
  assert.ok(w.height(-504,6140)>14.8)
  // Separate surface rules apply at the lock and on inland service roads.
  assert.equal(w.wet(-1528.1,-1425.34),false)
  for(const [a,b] of [[-6242,-679],[-5942,-1173],[-6203,-702],[-5843,-1018]])assert.ok(w.wet(a,b))
})

test('both lanes, edges and pavements follow a dry grade across the page seam',()=>{
  assert.deepEqual(road.p.at(-1),south.p[0])
  for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],[a,b]=line[i],length=Math.hypot(a-x,b-z)
    const u=(a-x)/length,v=(b-z)/length
    const at=(s:number,o:number):Point=>[x+s*u-o*v,z+s*v+o*u]
    for(const o of [-3.71,-2.9,-1.45,0,1.45,2.9,3.71])for(let s=0;s<length;s+=.1){
      const [a,b]=at(s,o),y=w.height(a,b)
      assert.ok(!w.wet(a,b,y))
      assert.ok(Math.abs(w.height(...at(s+.2,o))-y)<.30*.2)
      assert.ok(Math.abs(w.height(...at(s,o+.6))-w.height(...at(s,o-.6)))<.12*1.2)
    }
  }
})

test('cars and walkers cross the buried reach in both directions without entering the water',()=>{
  const [[x,z],[a,b]]=road.p.slice(-2),length=Math.hypot(a-x,b-z)
  const u=(a-x)/length,v=(b-z)/length
  for(const direction of [1,-1])for(const offset of [-3.71,-1.45,1.45,3.71]){
    const p=new Player(w)
    const start=direction===1?-7:13
    p.drive=Math.abs(offset)<2
    p.x=x+u*start-v*offset
    p.z=z+v*start+u*offset
    p.y=w.ground(p.x,p.z,undefined,p.drive)
    p.yaw=Math.atan2(u*direction,-v*direction)
    const distance=()=>direction*((p.x-x)*u+(p.z-z)*v-start)
    for(let i=0;i<450&&distance()<20;i++){
      p.tick(1/30,1,0,false,false,false)
      assert.ok(!w.wet(p.x,p.z,p.y)&&p.free(p.x,p.z))
      assert.ok(Math.abs(p.y-w.ground(p.x,p.z,p.y,p.drive))<.05)
    }
    assert.ok(distance()>=20)
  }
})
