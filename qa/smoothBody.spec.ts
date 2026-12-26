import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {smoothBody} from '../src/smoothBody.ts'

// The painted shell of the 2109, in metres as garage.ts scales it.
function shell(){
  const file=readFileSync('assets/samara.glb'),size=file.readUInt32LE(12)
  const json=JSON.parse(file.toString('utf8',20,20+size)),bin=file.subarray(28+size)
  const read=(id:number,width:number)=>{
    const a=json.accessors[id],v=json.bufferViews[a.bufferView],wide=a.componentType===5125,real=a.componentType===5126
    const bytes=wide||real?4:2,stride=v.byteStride??bytes*width,at=(v.byteOffset??0)+(a.byteOffset??0),out:number[]=[]
    for(let i=0;i<a.count;i++)for(let k=0;k<width;k++){
      const o=at+i*stride+k*bytes
      out.push(real?bin.readFloatLE(o):wide?bin.readUInt32LE(o):bin.readUInt16LE(o))
    }
    return out
  }
  const part=json.meshes.flatMap((m:{primitives:{material:number;indices:number;attributes:Record<string,number>}[]})=>m.primitives)
    .find((p:{material:number})=>json.materials[p.material].name==='material_12')
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(read(part.attributes.POSITION,3),3))
  g.setAttribute('normal',new T.Float32BufferAttribute(read(part.attributes.NORMAL,3),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(read(part.attributes.TEXCOORD_0,2),2))
  g.setIndex(read(part.indices,1))
  g.computeBoundingBox()
  const d=g.boundingBox!.getSize(new T.Vector3()),k=4.01/Math.max(d.x,d.y,d.z)
  return g.scale(k,k,k)
}
// Share of the surface lit as flat plates: all three corners point one way.
function flatShare(g:T.BufferGeometry){
  const {position,normal}=g.attributes,index=g.index!,p=[0,1,2].map(()=>new T.Vector3()),n=[0,1,2].map(()=>new T.Vector3())
  let flat=0,all=0
  for(let i=0;i<index.count;i+=3){
    for(let k=0;k<3;k++){p[k].fromBufferAttribute(position,index.getX(i+k));n[k].fromBufferAttribute(normal,index.getX(i+k))}
    const area=p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).length()
    all+=area
    if(n[0].dot(n[1])>.99999&&n[0].dot(n[2])>.99999)flat+=area
  }
  return flat/all
}
const borders=(g:T.BufferGeometry)=>{
  const {position}=g.attributes,seen=new Map<string,number>(),id=(i:number)=>[0,1,2].map(k=>Math.round(position.getComponent(i,k)*5e3)).join()
  for(let i=0;i<g.index!.count;i++){
    const a=id(g.index!.getX(i)),b=id(g.index!.getX(i%3===2?i-2:i+1)),key=a<b?a+'|'+b:b+'|'+a
    if(a!==b)seen.set(key,(seen.get(key)??0)+1)
  }
  return [...seen.values()].filter(n=>n===1).length
}

test('the shell of the 2109 is no longer lit as flat plates',()=>{
  const before=shell(),after=smoothBody(before)
  assert.ok(flatShare(before)>.95)
  assert.ok(flatShare(after)<.35,`${flatShare(after)}`)
  assert.equal(after.index!.count,before.index!.count*9)
})

test('no seam opens and the outline stays within the bumpers and seals',()=>{
  const before=shell(),after=smoothBody(before)
  // Three pieces of every old border, and none that was not there.
  assert.ok(borders(after)<=borders(before)*3+6,`${borders(before)} -> ${borders(after)}`)
  before.computeBoundingBox();after.computeBoundingBox()
  assert.ok(before.boundingBox!.min.distanceTo(after.boundingBox!.min)<.02)
  assert.ok(before.boundingBox!.max.distanceTo(after.boundingBox!.max)<.02)
  for(const v of after.attributes.position.array)assert.ok(Number.isFinite(v))
})

test('a box keeps its sharp edges and its flat sides',()=>{
  const box=smoothBody(new T.BoxGeometry(1,1,1))
  assert.ok(flatShare(box)>.999)
  box.computeBoundingBox()
  assert.deepEqual(box.boundingBox!.getSize(new T.Vector3()).toArray(),[1,1,1])
})
