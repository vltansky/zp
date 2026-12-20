import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {Box3,Vector3,type Mesh} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {railOffset} from '../src/tramPlan.ts'

// assets/tram.glb is built by data/prepareTram.mjs from the CC BY 71-605
// (KTM-5) donor in assets/tram-CREDITS.txt.
const bytes=readFileSync('assets/tram.glb')
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
scene.updateMatrixWorld(true)
const node=(name:string)=>{
  const o=scene.getObjectByName(name)
  assert.ok(o,'missing '+name)
  return o
}
const meshes=(name:string)=>{
  const out:Mesh[]=[]
  node(name).traverse(o=>{if((o as Mesh).isMesh)out.push(o as Mesh)})
  return out
}

test('71-605 body keeps the reference size',()=>{
  const body=new Box3().setFromObject(node('KTM5_body'))
  const size=body.getSize(new Vector3())
  assert.ok(Math.abs(size.x-2.6)<.02,'width '+size.x)
  assert.ok(size.z>15&&size.z<15.6,'length over couplers '+size.z)
  // Donor roof at the common scale; the real roof height is not confirmed.
  assert.ok(body.max.y>3.1&&body.max.y<3.3,'roof '+body.max.y)
  // Forward is -Z: the cab end. The lamp mesh also holds the tail lamps.
  const lamps=new Box3().setFromObject(scene.getObjectByName('KTM5_body_lamp')!)
  assert.ok(lamps.min.z<-6.5,'headlamps at '+lamps.min.z)
})

test('bogies pivot 7.5 m apart and stand on the mapped rails',()=>{
  const front=node('KTM5_bogieFront'),rear=node('KTM5_bogieRear')
  assert.ok(Math.abs(rear.position.z-front.position.z-7.5)<.01)
  assert.ok(Math.abs(front.position.z+rear.position.z)<.01,'origin between bogies')
  const rail=railOffset({gauge:1524} as Parameters<typeof railOffset>[0])
  for(const bogie of [front,rear]){
    const contacts:Vector3[]=[]
    for(const m of meshes(bogie.name)){
      const p=m.geometry.attributes.position
      // Local to the pivot, so a bogie can turn under the body on curves.
      for(let i=0;i<p.count;i++)if(p.getY(i)<.02)contacts.push(new Vector3().fromBufferAttribute(p,i))
    }
    assert.ok(contacts.length>8,bogie.name)
    for(const c of contacts){
      assert.ok(Math.abs(Math.abs(c.x)-rail)<.04,`${bogie.name} tread ${c.x.toFixed(3)} against rail ${rail.toFixed(3)}`)
      assert.ok(Math.abs(c.z)<1.1,`${bogie.name} axle ${c.z.toFixed(3)}`)
    }
    for(const side of [-1,1])for(const axle of [-1,1])
      assert.ok(contacts.some(c=>Math.sign(c.x)===side&&Math.sign(c.z)===axle),`${bogie.name} wheel ${side} ${axle}`)
  }
})

test('pantograph is separate and the tram stays within budget',()=>{
  const pan=new Box3().setFromObject(node('KTM5_pantograph'))
  assert.ok(pan.min.y>2.9&&pan.max.y<4,'folded pantograph '+pan.min.y+' '+pan.max.y)
  let triangles=0
  scene.traverse(o=>{const m=o as Mesh;if(m.isMesh)triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3})
  assert.ok(triangles<32000,'triangles '+triangles)
})
