import test from 'node:test'
import assert from 'node:assert/strict'
import {bakeOcclusion,type BakePart} from '../src/carBake.ts'

const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
// A horizontal quad facing `up` at height y, as two triangles.
function quad(y:number,size:number,up:number,matrix=identity):BakePart{
  const s=size/2
  const position=new Float32Array([-s,y,-s,s,y,-s,s,y,s,-s,y,-s,s,y,s,-s,y,s])
  const normal=new Float32Array(18).map((_,i)=>i%3===1?up:0)
  return {position,normal,index:null,matrix,wheel:false,twoSided:false,occluder:true}
}

test('a roof shades the floor under it, open sky does not', ()=>{
  // A small floor patch on the road under a wide roof 0.3 m above.
  const [floor,roof]=bakeOcclusion([quad(.02,.2,1),quad(.32,1.6,1)]).bytes
  const centre=(bytes:Uint8Array)=>Math.max(...Array.from({length:bytes.length/2},(_,i)=>bytes[i*2]))
  assert.ok(centre(floor)>150,'floor under the roof is occluded: '+centre(floor))
  assert.ok(centre(roof)<10,'roof facing the sky stays open: '+centre(roof))
})

test('the road occludes downward faces', ()=>{
  const [under]=bakeOcclusion([quad(.15,1,-1),quad(0,.01,1)]).bytes
  assert.ok(under[0]>200,'underbody facing the road: '+under[0])
})

test('a mirrored part keeps its normals outward', ()=>{
  // Mirror in X: the up-facing roof must still read as open.
  const mirror=[-1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
  const [roof]=bakeOcclusion([quad(.6,1,1,mirror),quad(0,.01,1)]).bytes
  assert.ok(roof[0]<10,'mirrored roof stays open: '+roof[0])
})
