import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dracoModel} from '../dracoModels.mjs'
import {compactModel} from '../mobileModels.mjs'

// assets/footballer.glb as data/footballer.mjs packs it: every clip skinned here as
// the shader of src/matchday/players.ts does it.
const file=readFileSync('assets/footballer.glb'),length=file.readUInt32LE(12),g=JSON.parse(file.subarray(20,20+length).toString()),bin=file.subarray(28+length)
const sizes:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}
function read(index:number){
  const a=g.accessors[index],v=g.bufferViews[a.bufferView],n=sizes[a.type],wide=a.componentType===5122||a.componentType===5123?2:1,stride=v.byteStride??n*wide,out:number[][]=[]
  for(let i=0;i<a.count;i++)out.push(Array.from({length:n},(_,k)=>{
    const at=v.byteOffset+i*stride+k*wide
    return a.componentType===5122?bin.readInt16LE(at):a.componentType===5123?bin.readUInt16LE(at):a.componentType===5120?bin.readInt8(at):bin.readUInt8(at)
  }))
  return out
}
const {attributes}=g.meshes[0].primitives[0],extras=g.nodes[0].extras
const position=read(attributes.POSITION).map(p=>p.map(x=>x/8000)),joints=read(attributes.JOINTS_0),weights=read(attributes.WEIGHTS_0),parts=read(attributes._PART).map(p=>p[0])
const clips=Buffer.from(extras.poses,'base64'),rows=Array.from({length:clips.length/8},(_,r)=>[0,1,2,3].map(k=>clips.readInt16LE(r*8+k*2)/8192))
const place=(frame:number,i:number)=>[0,1,2].map(k=>{
  let sum=0
  for(let c=0;c<4;c++){
    const m=rows[(frame*extras.bones+joints[i][c])*3+k],p=position[i]
    sum+=weights[i][c]/255*(m[0]*p[0]+m[1]*p[1]+m[2]*p[2]+m[3])
  }
  return sum
})
const boots=parts.flatMap((p,i)=>p===4?[i]:[]),all=parts.flatMap((p,i)=>p<7&&i%5===0?[i]:[])

test('footballer: a grown man with every part of his kit at each level of detail',()=>{
  const body=position.filter((_,i)=>parts[i]===0)
  assert.ok(Math.max(...body.map(p=>p[1]))>1.7&&Math.min(...boots.map(i=>position[i][1]))>-.002)
  const levels=g.meshes[0].primitives.map((p:{indices:number})=>read(p.indices).map(i=>i[0]))
  assert.equal(levels.length,3)
  levels.forEach((index:number[],l:number)=>{
    assert.ok(index.length/3<[13500,4200,1600][l],'triangles of level '+l)
    for(const part of [0,1,2,3,4,7,8,9])assert.ok(index.some(i=>parts[i]===part),`part ${part} at level ${l}`)
  })
})

test('footballer: nobody sinks into the grass, flies or tears in any clip',()=>{
  extras.clips.forEach((name:string,c:number)=>{
    for(let f=0;f<extras.frames;f++){
      const frame=c*extras.frames+f,low=Math.min(...boots.map(i=>place(frame,i)[1]))
      assert.ok(low>-.02&&low<.2,`${name} ${f}: boots at ${low.toFixed(3)}`)
      for(const i of all){
        const p=place(frame,i)
        assert.ok(Math.hypot(p[0],p[2])<1.7&&p[1]>-.2&&p[1]<2.45,`${name} ${f}: ${p.map(x=>x.toFixed(2))}`)
      }
    }
  })
})

test('footballer: the strides close their circle and differ in length',()=>{
  for(const name of ['idle','walk','jog','run','celebrate','clap']){
    const from=extras.clips.indexOf(name)*extras.frames
    for(const i of boots)assert.deepEqual(place(from,i),place(from+extras.frames-1,i),name)
  }
  const [walk,jog,run]=extras.cycles
  assert.ok(walk>1&&walk<jog&&jog<run&&run<4)
})

test('footballer: the packed build keeps his parts and his clips',async()=>{
  const packed=await dracoModel(await compactModel(file)),scene=JSON.parse(packed.subarray(20,20+packed.readUInt32LE(12)).toString())
  assert.deepEqual(scene.nodes[0].extras,extras)
  for(const p of scene.meshes[0].primitives){
    assert.deepEqual(Object.keys(p.attributes),Object.keys(attributes))
    assert.ok('_PART' in p.extensions.KHR_draco_mesh_compression.attributes)
  }
})
