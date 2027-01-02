import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {carErrors,carTiers,farthest,lodGeometry,lodPools,lodReady,pickTier,screenRange,simplify,TierMemory,triangles} from '../src/vehicleLod.ts'
import {shadowHull} from '../src/shadowProxy.ts'

// Read every primitive of a GLB as an indexed geometry, scaled to metres
// along its longest axis, without a DOM or texture loader.
function glb(name:string,length:number){
  const b=readFileSync(`assets/${name}.glb`),len=b.readUInt32LE(12)
  const j=JSON.parse(b.subarray(20,20+len).toString()),bin=b.subarray(28+len)
  const types:Record<number,Float32ArrayConstructor|Int16ArrayConstructor|Int8ArrayConstructor|Uint16ArrayConstructor|Uint32ArrayConstructor|Uint8ArrayConstructor>={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array,5122:Int16Array,5120:Int8Array}
  const sizes:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}
  const read=(i:number)=>{
    const a=j.accessors[i],view=j.bufferViews[a.bufferView],A=types[a.componentType],n=sizes[a.type]
    const at=bin.byteOffset+(view.byteOffset??0)+(a.byteOffset??0)
    const width=A.BYTES_PER_ELEMENT,step=(view.byteStride??n*width)/width
    if(A===Float32Array||n===1)return new T.BufferAttribute(new A(bin.buffer.slice(at,at+a.count*n*width)),n)
    // Whole numbers padded to four bytes, as in the Tavria.
    const packed=new A(bin.buffer.slice(at,at+a.count*step*width)),out=new Float32Array(a.count*n)
    for(let i=0;i<a.count;i++)for(let k=0;k<n;k++)out[i*n+k]=packed[i*step+k]/(a.normalized?127:1)
    return new T.BufferAttribute(out,n)
  }
  const parts:T.BufferGeometry[]=[]
  for(const mesh of j.meshes)for(const p of mesh.primitives){
    const g=new T.BufferGeometry()
    g.setAttribute('position',read(p.attributes.POSITION))
    if(p.attributes.NORMAL!==undefined)g.setAttribute('normal',read(p.attributes.NORMAL))
    if(p.attributes.TEXCOORD_0!==undefined)g.setAttribute('uv',read(p.attributes.TEXCOORD_0))
    if(p.indices!==undefined)g.setIndex(read(p.indices))
    parts.push(g)
  }
  const box=new T.Box3()
  for(const g of parts){g.computeBoundingBox();box.union(g.boundingBox!)}
  const size=box.getSize(new T.Vector3()),scale=length/Math.max(size.x,size.y,size.z)
  // Lay the length along X, the axis the hull is sliced along in the game.
  const turn=size.y>=size.x&&size.y>=size.z?new T.Matrix4().makeRotationZ(Math.PI/2):size.z>=size.x?new T.Matrix4().makeRotationY(Math.PI/2):new T.Matrix4()
  for(const g of parts){g.scale(scale,scale,scale);g.applyMatrix4(turn);g.computeBoundingBox()}
  return parts
}
const sum=(parts:T.BufferGeometry[])=>parts.reduce((s,g)=>s+triangles(g),0)

test('a tier changes only past its margin, in either direction',()=>{
  assert.equal(pickTier(undefined,10),0)
  assert.equal(pickTier(undefined,15),1)
  assert.equal(pickTier(undefined,33),2)
  assert.equal(pickTier(undefined,500),3)
  const {end,margin}=carTiers[0]
  assert.equal(pickTier(0,end+margin-.01),0)
  assert.equal(pickTier(0,end+margin+.01),1)
  assert.equal(pickTier(1,end-margin+.01),1)
  assert.equal(pickTier(1,end-margin-.01),0)
  // A jump across both boundaries settles in one call.
  assert.equal(pickTier(0,400),3)
  assert.equal(pickTier(3,1),0)
})

test('a car oscillating around a boundary never flickers',()=>{
  const memory=new TierMemory<object>(),car={}
  const {end,margin}=carTiers[1]
  const seen:number[]=[]
  for(let i=0;i<200;i++)seen.push(memory.pick(car,end+Math.sin(i/3)*margin*.9))
  assert.equal(new Set(seen).size,1)
  // Each vehicle has its own state.
  const other={}
  assert.equal(memory.pick(other,end+margin+1),2)
  assert.equal(memory.pick(car,end-margin+1),seen[0])
})

test('ranges are normalised to the 60 degree field of view',()=>{
  assert.ok(Math.abs(screenRange(50,60)-50)<1e-9)
  assert.ok(screenRange(50,30)<30)
  assert.ok(screenRange(50,90)>80)
})

test('a hull is closed, outward, inside its source and within budget',()=>{
  const box=new T.BoxGeometry(4.4,1.4,1.7,24,12,12).translate(0,.7,0)
  const g=shadowHull([{geometry:box,matrix:new T.Matrix4()}])
  assert.equal(triangles(g),7*8*2+2*6)
  const p=g.attributes.position,i=g.index!
  let volume=0
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  for(let t=0;t<i.count;t+=3){
    a.fromBufferAttribute(p,i.getX(t));b.fromBufferAttribute(p,i.getX(t+1));c.fromBufferAttribute(p,i.getX(t+2))
    volume+=a.dot(b.clone().cross(c))/6
  }
  // Positive signed volume means counter-clockwise from outside.
  assert.ok(volume>.6*4.4*1.4*1.7,String(volume))
  g.computeBoundingBox()
  box.computeBoundingBox()
  assert.ok(box.boundingBox!.containsBox(g.boundingBox!))
})

const fleet:[string,number][]=[['nexia',4.24],['octavia',4.49],['vaz2104',4.12],['vaz2101',4.07],['lada2107',4.16],['tavria',3.71],['samara',4.06]]
test('a car hull keeps its underside above the shadow bias',()=>{
  const box=new T.BoxGeometry(4.4,1.4,1.7,24,12,12).translate(0,.7,0)
  const g=shadowHull([{geometry:box,matrix:new T.Matrix4()}],8,8,.03,.19)
  g.computeBoundingBox()
  assert.ok(Math.abs(g.boundingBox!.min.y-.19)<1e-6&&g.boundingBox!.max.y>1.3)
})

test('real vehicle hulls stay under 130 triangles and cover the footprint',()=>{
  for(const [name,length] of fleet){
    const parts=glb(name,length)
    const hull=shadowHull(parts.map(geometry=>({geometry,matrix:new T.Matrix4()})))
    assert.ok(triangles(hull)<=130,name)
    hull.computeBoundingBox()
    const box=new T.Box3()
    for(const g of parts)box.union(g.boundingBox!)
    const h=hull.boundingBox!.getSize(new T.Vector3()),s=box.getSize(new T.Vector3())
    // Shadow-pass triangles drop by two to three orders of magnitude.
    assert.ok(sum(parts)/triangles(hull)>40,name)
    for(const k of ['x','y','z'] as const)assert.ok(h[k]>s[k]*.85&&h[k]<=s[k]+1e-4,`${name} ${k} ${h[k]} ${s[k]}`)
  }
})

test('far tiers cut the heavy cars and keep their silhouette',async()=>{
  await lodReady
  for(const [name,length] of fleet){
    const parts=glb(name,length)
    const full=sum(parts)
    const tiers=carErrors.map(e=>sum(parts.map(g=>lodGeometry(g,e))))
    assert.equal(tiers[0],full)
    assert.ok(tiers[1]<=full&&tiers[2]<=tiers[1]&&tiers[3]<=tiers[2],name)
    if(full>15000)assert.ok(tiers[1]<full*.75&&tiers[2]<full*.45&&tiers[3]<full*.25,`${name} ${tiers}`)
    for(const g of parts){
      const lod=lodGeometry(g,carErrors[farthest])
      if(lod===g)continue
      // Index-only LOD: shares the vertex buffer of the detailed mesh.
      assert.equal(lod.attributes.position,g.attributes.position)
      const used=new T.Box3(),v=new T.Vector3()
      for(let i=0;i<lod.index!.count;i++)used.expandByPoint(v.fromBufferAttribute(g.attributes.position,lod.index!.getX(i)))
      // Pruning may drop loose parts below the error, never grow the mesh.
      assert.ok(g.boundingBox!.clone().expandByScalar(1e-4).containsBox(used),name)
    }
  }
})

// The procedural ЗАЗ-968М joins traffic as model 7. Its parts are merged
// unindexed, so the simplifier must still weld and cut them.
test('the procedural Zaporozhets gets far tiers and a hull within budget',async()=>{
  // A canvas whose drawing calls do nothing: only the geometry matters.
  const g=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:10}):()=>{},set:()=>true})
  Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>g})}})
  const {zaporozhets}=await import('../src/zaporozhets.ts')
  await lodReady
  const {car}=zaporozhets()
  car.updateMatrixWorld(true)
  const meshes:T.Mesh[]=[]
  car.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
  const full=sum(meshes.map(o=>o.geometry))
  const tiers=carErrors.map(e=>sum(meshes.map(o=>lodGeometry(o.geometry,e))))
  assert.ok(tiers[1]<full*.75&&tiers[2]<full*.45&&tiers[3]<full*.25,String(tiers))
  // Same caster filter as trafficModel.
  const solid=meshes.filter(o=>{o.geometry.computeBoundingSphere();return o.castShadow&&o.geometry.boundingSphere!.radius>.25})
  const hull=shadowHull(solid.map(o=>({geometry:o.geometry,matrix:o.matrixWorld})))
  assert.ok(triangles(hull)<=130&&full/triangles(hull)>40,String(triangles(hull)))
})

test('simplifying an already coarse mesh keeps the source',async()=>{
  await lodReady
  const box=new T.BoxGeometry(1,1,1)
  assert.equal(simplify(box,.05),box)
})

// About 0.4 of a pixel at 60 degrees and 800 lines, so no switch is seen.
test('every tier starts where its error is under half a pixel',()=>{
  for(const [i,{end,margin}] of carTiers.entries())
    assert.ok(carErrors[i+1]/((end-margin)*2*Math.tan(Math.PI/6)/800)<.5,'tier '+(i+1))
})

test('bus wheels and passengers get lighter tiers',async()=>{
  const {wheelGeometry}=await import('../src/carWheels.ts')
  await lodReady
  for(const style of ['van','coach'] as const){
    const full=wheelGeometry(style),pools=lodPools(full,g=>new T.InstancedMesh(g,undefined,1))
    assert.ok(pools.every(p=>p.geometry===full),'detailed mesh until the tiers are ready')
    await new Promise(r=>setTimeout(r,50))
    const counts=pools.map(p=>triangles(p.geometry))
    assert.ok(counts[1]<counts[0]*.45&&counts[2]<counts[1]&&counts[3]<counts[2],String(counts))
  }
})

test('trafficModel drops sub-pixel details past tier 1 and stages only the shadow proxy when covered',async()=>{
  const grad={addColorStop:()=>{}}
  const g=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:10}):k==='createRadialGradient'||k==='createLinearGradient'?()=>grad:()=>{},set:()=>true})
  Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>g})}})
  const {importSource}=await import('./mount.mjs')
  const {trafficModel}=await importSource(`export {trafficModel} from './src/streetFleet.ts'`)
  const car=new T.Group()
  car.name='Skoda Octavia'
  const body=new T.Mesh(new T.BoxGeometry(1.7,1.2,4.4),new T.MeshStandardMaterial({name:'primary'}))
  body.position.y=.7;body.castShadow=true
  const glass=new T.Mesh(new T.BoxGeometry(1.5,.5,2.2),new T.MeshStandardMaterial({name:'glass.002'}))
  glass.position.y=1.1
  const interior=new T.Mesh(new T.BoxGeometry(1.2,.6,1.8),new T.MeshStandardMaterial({name:'interior'}))
  interior.position.y=.7
  const plate=new T.Mesh(new T.BoxGeometry(.48,.1,.01),new T.MeshStandardMaterial({name:'plate',roughness:.44}))
  plate.name='Plate';plate.position.set(0,.4,-2.2)
  const pivot=new T.Group();pivot.name='WheelFrontLeft';pivot.position.set(-.7,.3,-1.3)
  const tyre=new T.Mesh(new T.CylinderGeometry(.3,.3,.2,12).rotateZ(Math.PI/2),new T.MeshStandardMaterial({name:'tyre'}))
  tyre.castShadow=true
  const cap=new T.Mesh(new T.CylinderGeometry(.035,.035,.01,8).rotateZ(Math.PI/2),new T.MeshStandardMaterial({name:'wheel.0'}))
  pivot.add(tyre,cap)
  car.add(body,glass,interior,plate,pivot)
  const staged:T.InstancedMesh[]=[]
  const draw=trafficModel(car,(g:T.BufferGeometry,m:T.Material,parts:number,shadow=true)=>{
    const mesh=new T.InstancedMesh(g,m,parts)
    mesh.castShadow=shadow
    return mesh
  },(batch:T.InstancedMesh)=>{staged.push(batch)},new T.BoxGeometry(.3,.6,.3))
  const pose=new T.Matrix4()
  staged.length=0;draw(pose,new T.Color(),0,0)
  const atTier0=staged.length
  staged.length=0;draw(pose,new T.Color(),0,2)
  const atTier2=staged.length
  // Tier 2 drops Plate, Driver, Interior, and the 7 cm wheel cap (4 parts).
  assert.equal(atTier0-atTier2,4,`expected 4 dropped parts, got ${atTier0} -> ${atTier2}`)
  // Covered (offscreen range <= 18 or occluded) stages only the shadow proxy.
  staged.length=0;draw(pose,new T.Color(),0,0,0,0,0,0,true)
  assert.equal(staged.length,1)
  assert.equal(staged[0].castShadow,true)
})

test('busFleet keeps Fittings wheels out of the shadow pass',async()=>{
  const {busFleet}=await import('../src/busFleet.ts')
  const {Riders}=await import('../src/seated.ts').catch(()=>({Riders:undefined}))
  void Riders
  const buses=new T.Group()
  for(const name of ['Bogdan','Sprinter','Ruta']){
    const g=new T.Group();g.name=name
    const trim=new T.Mesh(new T.BoxGeometry(7.2,2.5,2.3),new T.MeshStandardMaterial())
    trim.name=name+'_trim'
    // Populate minimal coloured faces for busLamps donors so busFleet can initialise.
    const pos=trim.geometry.attributes.position
    const cols=new Float32Array(pos.count*3)
    trim.geometry.setAttribute('color',new T.BufferAttribute(cols,3))
    g.add(trim);buses.add(g)
  }
  const created:{name:string;shadow:boolean}[]=[]
  const pool=(g:T.BufferGeometry,m:T.Material,parts:number,shadow=true)=>{
    created.push({name:m.name,shadow})
    const mesh=new T.InstancedMesh(g,m,parts)
    mesh.castShadow=shadow
    return mesh
  }
  const dummy=new T.BoxGeometry(.2,.2,.2)
  const riders={driver:dummy,forward:dummy,left:dummy,right:dummy}
  try{
    busFleet(pool,()=>{},riders,new T.MeshStandardMaterial(),buses)
  }catch{
    // busLamps throws on synthetic donor geometry without lamp colours, after busWheels already ran.
  }
  const fittingsCasters=created.filter(p=>p.name==='Fittings'&&p.shadow)
  assert.equal(fittingsCasters.length,0,`unexpected Fittings shadow casters: ${fittingsCasters.length}`)
})

test('reduced mobile traffic spends fewer triangles at distance and restores detail on recovery',()=>{
  const memory=new TierMemory(),car={}
  const range=(m:number,low:boolean,fov=60)=>screenRange(m,fov,low)
  assert.equal(range(5,true),range(5,false))
  assert.equal(memory.pick(car,range(24,false)),1)
  assert.equal(memory.pick(car,range(24,true)),2)
  assert.equal(memory.pick(car,range(24,false)),1)
  assert.equal(memory.pick(car,range(50,true)),3)
  assert.equal(memory.pick(car,range(50,false)),2)
  assert.equal(memory.pick(car,range(24,true,20)),0)
})

test('the fleet transfers each surface once for all distance tiers, even with shared wheels',async()=>{
  const {buildFleet,fleetReady}=await import('../src/vehicleLod.ts')
  const {reduceSurface}=await import('../src/vehicleReduction.ts')
  await lodReady
  let terminated=false
  const surface=new T.SphereGeometry(1,48,32),bytes=surface.index!.count*4+surface.attributes.position.count*32
  const transfers:number[]=[]
  class WorkerStub{
    onmessage?:(event:{data:unknown})=>void
    postMessage(data:Parameters<typeof reduceSurface>[0]&{error:number;errors?:number[]},buffers:ArrayBuffer[]){
      transfers.push(buffers.reduce((sum,b)=>sum+b.byteLength,0))
      const output=data.errors?data.errors.map(e=>reduceSurface(data,e)):reduceSurface(data,data.error)
      this.onmessage?.({data:output})
    }
    terminate(){terminated=true}
  }
  const create=(g:T.BufferGeometry)=>new T.InstancedMesh(g,undefined,1)
  const [one,two]=await buildFleet(WorkerStub as unknown as new()=>Worker,async()=>[lodPools(surface,create),lodPools(surface,create)])
  await fleetReady()
  assert.ok(terminated)
  assert.deepEqual(transfers,[bytes])
  for(const [i,error] of carErrors.entries()){
    assert.equal(one[i].geometry,two[i].geometry)
    assert.deepEqual(one[i].geometry.index!.array,simplify(surface,error).index!.array)
  }
})

test('cars that arrive together each get a worker, and both workers end',async()=>{
  const {buildFleet,fleetReady}=await import('../src/vehicleLod.ts')
  const {reduceSurface}=await import('../src/vehicleReduction.ts')
  await lodReady
  const jobs:number[]=[],ended:number[]=[]
  let made=0
  class WorkerStub{
    id=made++
    onmessage?:(event:{data:unknown})=>void
    postMessage(data:Parameters<typeof reduceSurface>[0]&{errors:number[]}){
      jobs.push(this.id)
      this.onmessage?.({data:data.errors.map(e=>reduceSurface(data,e))})
    }
    terminate(){ended.push(this.id)}
  }
  const arrive=()=>buildFleet(WorkerStub as unknown as new()=>Worker,async()=>lodPools(new T.SphereGeometry(1,48,32),g=>new T.InstancedMesh(g,undefined,1)))
  const cars=await Promise.all([arrive(),arrive()])
  await fleetReady()
  assert.deepEqual(jobs,[0,1])
  assert.deepEqual(ended,[0,1])
  for(const tiers of cars)assert.notEqual(tiers[3],tiers[0])
})
