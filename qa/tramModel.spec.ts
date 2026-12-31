import {t6Body} from '../src/t6Body.ts'
import {tramDoors,halfLength} from '../src/trams.ts'
import {isT6} from '../src/tramModel.ts'
import {tramLines} from '../src/tramTrack.ts'
import {tramDetails} from '../src/tramDetails.ts'
import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {Box3,Vector3,Matrix4,InstancedMesh,Mesh,Raycaster} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {railOffset} from '../src/tramPlan.ts'

// assets/tram.glb is a Tatra T3 built by data/makeTram.mjs.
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

test('Tatra T3 body keeps the published size',()=>{
  const body=new Box3().setFromObject(node('T3_body'))
  const size=body.getSize(new Vector3())
  assert.ok(size.x>2.5&&size.x<2.85,'width with mirrors '+size.x)
  assert.ok(size.z>14&&size.z<14.7,'length over couplers '+size.z)
  assert.ok(body.max.y>3.05&&body.max.y<3.25,'roof '+body.max.y)
  // Forward is -Z: the cab end. The lamp mesh also holds the tail lamps.
  const lamps=new Box3().setFromObject(scene.getObjectByName('T3_body_lamp')!)
  assert.ok(lamps.min.z<-6.5,'headlamps at '+lamps.min.z)
})

test('bogies pivot 6.4 m apart and stand on the mapped rails',()=>{
  const front=node('T3_bogieFront'),rear=node('T3_bogieRear')
  assert.ok(Math.abs(rear.position.z-front.position.z-6.4)<.01)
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
  const pan=new Box3().setFromObject(node('T3_pantograph'))
  assert.ok(pan.min.y>2.9&&pan.max.y<4,'folded pantograph '+pan.min.y+' '+pan.max.y)
  let triangles=0
  scene.traverse(o=>{const m=o as Mesh;if(m.isMesh)triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3})
  assert.ok(triangles<32000,'triangles '+triangles)
})

test('raised collector stays connected to the roof and reaches the wire in every tier',()=>{
  const roof=new Box3().setFromObject(node('T3_body')).max.y
  const pieces:Box3[]=[]
  const draw=tramDetails((g,m,n)=>new InstancedMesh(g,m,n),(batch,pose)=>{
    if(!batch.geometry.boundingBox)batch.geometry.computeBoundingBox()
    pieces.push(batch.geometry.boundingBox!.clone().applyMatrix4(pose))
  })
  for(const tier of [0,1,2,3]){
    pieces.length=0
    draw(new Matrix4(),undefined,0,false,tier)
    const parts=pieces.filter(b=>b.max.y>roof&&b.min.x>1.2)
    let top=roof
    for(const part of parts.sort((a,b)=>a.min.y-b.min.y)){
      assert.ok(part.min.y<=top+.001,'gap at '+part.min.y)
      top=Math.max(top,part.max.y)
    }
    assert.ok(Math.abs(top-6.1)<.01)
  }
})

test('T6B5 shares the collision envelope, the three door centres and the pantograph seat',()=>{
  const {body,blue,glass}=t6Body()
  body.computeBoundingBox()
  const {min,max}=body.boundingBox!
  assert.ok(Math.abs(min.x+halfLength)<.001&&Math.abs(max.x-halfLength)<.001)
  assert.ok(max.z<1.45&&min.z> -1.45)
  assert.equal(body.attributes.position,blue.attributes.position)
  assert.notEqual(body.attributes.color,blue.attributes.color)
  assert.ok(body.index!.count/3<5000)
  const panes=glass.attributes.position
  for(const x of tramDoors){
    const xs=[]
    for(let i=0;i<panes.count;i++){
      if(Math.abs(panes.getX(i)-x)<.6&&panes.getZ(i)>1.2&&panes.getY(i)<1)xs.push(panes.getX(i))
    }
    assert.equal(xs.length,8)
    assert.ok(Math.abs((Math.min(...xs)+Math.max(...xs))/2-x)<.001)
  }
  const shell=new Mesh(body)
  const cast=(x:number,y:number,z:number,dy:number,dz:number)=>
    new Raycaster(new Vector3(x,y,z),new Vector3(0,dy,dz)).intersectObject(shell)[0]?.point
  assert.ok(cast(2.6,4,0,-1,0).y>=3.035,'roof reaches the collector base')
  assert.equal(cast(5.35,2,0,0,1),undefined,'door panes open onto the platform')
  assert.equal(cast(2.6,2,0,0,1),undefined,'window opens onto the street')
})

test('T3 remains in rotation everywhere and T6B5 joins the two documented routes',()=>{
  for(const line of tramLines){
    const seeds=Array.from({length:128},(_,seed)=>isT6({line,seed}))
    assert.ok(seeds.includes(false))
    assert.equal(seeds.filter(Boolean).length,['3','16'].includes(line.ref)?32:0)
  }
  assert.equal(isT6({seed:32}),false)
})
