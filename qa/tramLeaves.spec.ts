import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {doorOpenings,tramLeaves} from '../src/tramLeaves.ts'
import {tramDoors} from '../src/trams.ts'
import {t6Body} from '../src/t6Body.ts'

const bytes=readFileSync('assets/tram.glb')
const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
const t3:T.BufferGeometry[]=[]
scene.getObjectByName('T3_body')!.traverse(child=>{
  if(child instanceof T.Mesh&&child.material.name!=='glass')t3.push(child.geometry)
})
const {body,blue}=t6Body()
const material=new T.MeshBasicMaterial({side:T.DoubleSide})
for(const [name,parts] of [['T3',t3],['T6 red',[body]],['T6 blue',[blue]]] as const){
  test(name+' opens all three doorways for the occupant only',()=>{
    const original:T.Mesh[]=[],open:T.Mesh[]=[]
    for(const g of parts){
      const cut=doorOpenings(g,name!=='T3')
      assert.equal(cut.attributes.position,g.attributes.position)
      original.push(new T.Mesh(g,material))
      open.push(new T.Mesh(cut,material))
    }
    for(const mesh of [...original,...open]){
      if(name==='T3')mesh.rotation.y=-Math.PI/2
      mesh.updateMatrixWorld()
    }
    for(const x of tramDoors)for(const offset of [-.3,0,.3]){
      const ray=new T.Raycaster(new T.Vector3(x+offset,1.83,1),new T.Vector3(0,0,1),0,.4)
      assert.ok(ray.intersectObjects(original).length,'original frame at '+[x,offset])
      assert.equal(ray.intersectObjects(open).length,0,'blocked at '+[x,offset])
    }
  })
}

test('paired leaves share their hinges throughout opening and closing',()=>{
  const poses:T.Matrix4[]=[]
  const draw=tramLeaves((g,m)=>new T.InstancedMesh(g,m,12),(_,pose)=>poses.push(pose.clone()))
  for(const door of [0,.5,1,.5,0]){
    poses.length=0
    draw(new T.Matrix4(),door,true,true)
    assert.equal(poses.length,12)
    for(let i=0;i<12;i+=2){
      const side=i%4===0?-1:1
      const at=(n:number,x:number)=>new T.Vector3(x,0,0).applyMatrix4(poses[n])
      assert.ok(at(i,-side*.15).distanceTo(at(i+1,side*.15))<1e-6)
      const gap=Math.abs(at(i+1,-side*.15).x-tramDoors[Math.floor(i/4)])
      assert.ok(door===0?gap<1e-6:door===1?gap>.5:gap>.1&&gap<.3)
    }
  }
})
