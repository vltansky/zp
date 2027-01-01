import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {strapPath} from '../src/packStraps.ts'

// A trunk of elliptical rings hung on one bone, in the packed units of a scan.
function trunk(depth:number){
  const at:number[]=[],wide=.17
  for(let y=1;y<=1.48;y+=.01)for(let a=0;a<360;a+=3){
    const shrink=y>1.42?Math.sqrt(Math.max(0,1-((y-1.42)/.065)**2)):1
    at.push(wide*shrink*Math.sin(a*Math.PI/180)*8000,y*8000,depth*shrink*Math.cos(a*Math.PI/180)*8000)
  }
  const n=at.length/3,g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(new Int16Array(at),3))
  g.setAttribute('skinIndex',new T.BufferAttribute(new Uint8Array(n*4),4))
  g.setAttribute('skinWeight',new T.BufferAttribute(Float32Array.from({length:n*4},(_,i)=>i%4?0:1),4))
  return g
}
const still=[new Float32Array(new T.Matrix4().elements)]

test('rucksack straps lie on the chest of a slim and of a stout person',()=>{
  for(const depth of [.1,.13,.17]){
    const front=strapPath(trunk(depth),still,0).filter(([,y,z])=>z>.04&&y<1.42)
    assert.ok(front.length>=3)
    for(const [x,y,z] of front){
      // Distance from the cloth, measured along the ray from the spine.
      const r=Math.hypot(x,z),cloth=1/Math.hypot(x/r/.17,z/r/depth)
      assert.ok(r>cloth,`strap sinks at ${y}, depth ${depth}`)
      assert.ok(r-cloth<.03,`strap hovers ${(r-cloth).toFixed(3)} m at ${y}, depth ${depth}`)
    }
  }
})
test('a lean of the whole body moves no strap',()=>{
  const lean=new Float32Array(new T.Matrix4().makeRotationX(.2).setPosition(.3,0,1).elements)
  const a=strapPath(trunk(.13),still,0),b=strapPath(trunk(.13),[lean],0)
  a.forEach((p,i)=>p.forEach((v,k)=>assert.ok(Math.abs(v-b[i][k])<1e-4)))
})
