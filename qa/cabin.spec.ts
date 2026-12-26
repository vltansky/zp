import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Mesh,MeshBasicMaterial,Raycaster,Vector3,DoubleSide,type BufferGeometry} from 'three'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {doorOpenings,shuttleDoor} from '../src/busDoors.ts'
import {lining} from '../src/busLining.ts'
import {openSaloon,saloon,van} from '../src/saloon.ts'
import {shuttleMotion} from '../src/shuttleBody.ts'

const bytes=readFileSync('assets/minibuses.glb')
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
for(const name of ['Bogdan','Sprinter','Ruta']){
  const coach=name==='Bogdan'
  const body=scene.getObjectByName(name)!
  const meshes=body.children as Mesh<BufferGeometry,MeshBasicMaterial>[]
  for(const mesh of meshes)mesh.material.side=DoubleSide
  const fixed=meshes.filter(m=>!m.name.includes('_door'))
  const panes=fixed.filter(m=>m.name.endsWith('_glass'))
  const shell=fixed.filter(m=>!panes.includes(m))
  const ray=(x:number,y:number,side=1)=>new Raycaster(new Vector3(x,y,1.4*side),new Vector3(0,0,-side),0,.83)
  test(name+' side glass has real openings on both sides',()=>{
    for(const side of [-1,1])for(const x of coach?[-1.76,-.42,.99]:[-2.1,-.96]){
      const probe=ray(x,1.78,side)
      assert.ok(probe.intersectObjects(panes).length,'missing window '+x+' '+side)
      assert.equal(probe.intersectObjects(shell).length,0,'blocked window '+x+' '+side)
    }
  })
  test(name+' clears the full boarding path, including the upper landing',()=>{
    for(const [x] of coach?doorOpenings:[[shuttleDoor]]){
      for(const offset of [-.2,0,.2])for(const y of [.59,1.1,1.7,2.28]){
        assert.equal(ray(x+offset,y).intersectObjects(fixed).length,0,JSON.stringify({x,offset,y}))
      }
    }
    if(coach)return
    const door=meshes.filter(m=>m.name.includes('_door'))
    const entry=ray(shuttleDoor,1.05)
    assert.ok(entry.intersectObjects(door).length)
    const {dx,dz}=shuttleMotion(1,1)
    for(const m of door){m.position.set(dx,0,dz);m.updateMatrixWorld()}
    assert.equal(entry.intersectObjects(door).length,0)
  })
}

test('the Bogdan saloon opens down to its own floor and keeps doors, rows and head room clear',()=>{
  const mat=new MeshBasicMaterial({side:DoubleSide}),shell=(scene.getObjectByName('Bogdan')!.children as Mesh<BufferGeometry>[])
    .filter(m=>/_(paint|trim)$/.test(m.name))
  const down=(x:number,z:number)=>new Raycaster(new Vector3(x,1.9,z),new Vector3(0,-1,0),0,2)
  const before=new Set<number>()
  for(const x of [-2.6,-1,.4,1.6]){
    const hit=down(x,.1).intersectObjects(shell)[0]
    if(hit&&hit.point.y>1.3)before.add(x)
  }
  assert.equal(before.size,4,'the donor deck is gone, drop openSaloon')
  const open=shell.map(m=>new Mesh(openSaloon(m.geometry),mat)),room=new Mesh(saloon(),mat)
  for(const x of [-3.1,-2.6,-1,.4,1.6,2.35])for(const z of [-.1,.1,.25]){
    const hit=down(x,z).intersectObjects([...open,room])[0]
    assert.ok(hit&&hit.point.y<.72,`something above the aisle floor at ${x},${z}`)
  }
  // Boarding paths and the windows stay free of rails and panels.
  for(const [x] of doorOpenings)for(const offset of [-.2,0,.2])for(const y of [.8,1.1,1.7,2.2])
    assert.equal(new Raycaster(new Vector3(x+offset,y,1.4),new Vector3(0,0,-1),0,.9).intersectObject(room).length,0)
  for(const kind of [saloon(),van()]){
    kind.computeBoundingBox()
    const {min,max}=kind.boundingBox!
    assert.ok(max.y<2.5&&min.y>.6&&max.z<1.11&&min.z>-1.11)
  }
})

test('inner wheel wells separate the passenger compartment from the road',()=>{
  for(const [body,axles] of [[true,[-1.35,2.17]],[false,[-1.78,1.78]]] as const){
    const shell=new Mesh(lining(body),new MeshBasicMaterial({side:DoubleSide}))
    for(const x of axles)for(const sign of [-1,1]){
      const across=new Raycaster(new Vector3(x,.485,0),new Vector3(0,0,sign),0,.87)
      const down=new Raycaster(new Vector3(x,1.1,sign*.91),new Vector3(0,-1,0),0,.4)
      assert.ok(across.intersectObject(shell).length>0,'open wheel arch at '+x)
      assert.ok(down.intersectObject(shell).length>0,'exposed tire at '+x)
    }
  }
})

test('the wheel shelves of the lining stay inside the body sides',()=>{
  for(const name of ['Bogdan','Sprinter','Ruta']){
    const shell=(scene.getObjectByName(name)!.children as Mesh<BufferGeometry>[]).filter(m=>m.name.endsWith('_paint'))
    const p=lining(name==='Bogdan').attributes.position,seen=new Set<string>()
    for(let i=0;i<p.count;i++){
      const [x,y,z]=[p.getX(i),p.getY(i),p.getZ(i)],key=[x,y,z].map(v=>v.toFixed(3)).join()
      if(y<.9||y>1||Math.abs(z)<.8||seen.has(key))continue
      seen.add(key)
      const side=Math.sign(z),hit=new Raycaster(new Vector3(x,y,side*1.4),new Vector3(0,0,-side)).intersectObjects(shell)[0]
      assert.ok(hit&&hit.point.z*side>Math.abs(z),name+' lining outside the body at '+key)
    }
    assert.ok(seen.size)
  }
})

test('off-camera passengers and individual seat rows are culled without moving visible seats',async()=>{
  const {cabin}=await import('../src/cabin.ts')
  const {BoxGeometry,Frustum,Matrix4,PerspectiveCamera,InstancedMesh}=await import('three')
  const models={driver:new BoxGeometry(),left:new BoxGeometry(),right:new BoxGeometry(),forward:new BoxGeometry()}
  const positions:number[]=[]
  const draw=cabin((g,m)=>new InstancedMesh(g,m,13),(_,p)=>positions.push(p.elements[12]),models)
  const cam=new PerspectiveCamera(48,1,.05,500)
  const view=new Frustum()
  const capture=(target:number)=>{
    positions.length=0
    cam.position.set(0,1.52,4)
    cam.lookAt(0,1.52,target)
    cam.updateMatrixWorld()
    view.setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    draw(new Matrix4(),'coach',1234,4,view)
    return [...positions]
  }
  const near=capture(0)
  assert.ok(near.length>=6)
  assert.deepEqual(capture(10),[])
  assert.deepEqual(capture(0),near)
  cam.fov=17
  cam.updateProjectionMatrix()
  const close=capture(0)
  assert.ok(close.length>0&&close.length<near.length)
  assert.ok(close.every(x=>near.includes(x)))
})

test('the minibus driving position leaves head clearance under the sloping glass',async()=>{
  const {cabin}=await import('../src/cabin.ts')
  const {BoxGeometry,Frustum,Matrix4,InstancedMesh}=await import('three')
  const riders={driver:new BoxGeometry(),left:new BoxGeometry(),right:new BoxGeometry(),forward:new BoxGeometry()}
  const driver=new Vector3()
  const draw=cabin((g,m)=>new InstancedMesh(g,m,13),(batch,m)=>{
    if(batch.geometry===riders.driver)driver.setFromMatrixPosition(m)
  },riders)
  draw(new Matrix4(),'shuttle',1,5,new Frustum())
  assert.ok(driver.x>1&&driver.y>.9)
  for(const name of ['Sprinter','Ruta']){
    const roof=scene.getObjectByName(name)!
    const probe=new Raycaster(new Vector3(driver.x+.125,3,driver.z),new Vector3(0,-1,0))
    const top=probe.intersectObject(roof)[0]
    assert.ok(top&&top.point.y>driver.y+.94,name+' driver intersects glass')
  }
})

test('Ruta front corners wrap back from the centre of the bumper and lamps',()=>{
  const trim=scene.getObjectByName('Ruta_trim') as Mesh<BufferGeometry>
  const p=trim.geometry.attributes.position
  for(const y of [.649,.998]){
    const front=(outer:boolean)=>{
      let x=0
      for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-y)<.001&&(Math.abs(p.getZ(i))>.8)===outer)
        x=Math.max(x,p.getX(i))
      assert.ok(x>2.6)
      return x
    }
    assert.ok(front(true)<front(false)-.08,'flat or reversed corner at '+y)
  }
})
