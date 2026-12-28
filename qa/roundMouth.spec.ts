import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,MeshBasicMaterial,Raycaster,Vector3,type Mesh} from 'three'
import {buildBuildings,player,world} from './passageGeometry.mjs'
import type {Building} from '../src/types.ts'

const house:Building=world.city.buildings.find((b:Building)=>b.id===1180255541)!
const solid=new MeshBasicMaterial({side:DoubleSide})
// Probe the mapped ends independently of the renderer and collision helper.
for(const [end,next] of [[1,2],[37,36]]){
  const [x,z]=house.p[end],[a,b]=house.p[next],w=Math.hypot(a-x,b-z),u=(a-x)/w,v=(b-z)/w
  const sign=end===1?1:-1
  const at=(s:number,d:number):[number,number]=>[x+u*s-v*sign*d,z+v*s+u*sign*d]
  test('walk across the gallery threshold at '+end,()=>{
    for(let s=-.8;s<1.6;s+=.05)assert.ok(player.free(...at(s,1.8)),String(s))
    assert.ok(!player.free(...at(.45,.48)))
    assert.ok(!player.free(...at(.45,3.4)))
  })
  for(const lod of [0,1,2] as const)test('gallery opening and lintel '+end+' LOD '+lod,()=>{
    const group=buildBuildings([house],world.height,lod,world.doors)
    group.updateMatrixWorld(true)
    group.traverse((m:Mesh)=>{if(m.isMesh)m.material=solid})
    function hit(d:number,h:number){
      const [px,pz]=at(-1,d)
      const ray=new Raycaster(new Vector3(px,world.height(x,z)+h,pz),new Vector3(u,0,v),0,1.8)
      return ray.intersectObject(group,true).length>0
    }
    assert.ok(hit(1.8,4.5)&&hit(4,1.5))
    for(const d of [1.35,1.85,2.35])assert.ok(!hit(d,1.55),'blocked at '+d)
    group.traverse((m:Mesh)=>m.geometry?.dispose())
  })
}

// Harkusha's west view and Drobyazgina's reverse view show the projecting
// pair of bays over the first doorway, with the corner itself left clear.
for(const lod of [0,1,2] as const)test('paired loggias begin beyond the blank west corner LOD '+lod,()=>{
  const group=buildBuildings([house],world.height,lod,world.doors)
  group.updateMatrixWorld(true)
  group.traverse((m:Mesh)=>{if(m.isMesh)m.material=solid})
  const y=house.p.reduce((sum,[x,z])=>sum+world.height(x,z)/house.p.length,0)
  function projects(edge:number,t:number,h:number){
    const [x,z]=house.p[edge],[a,b]=house.p[edge+1],w=Math.hypot(a-x,b-z),u=(a-x)/w,v=(b-z)/w
    const start=new Vector3(x+t*(a-x)+v*2,y+h,z+t*(b-z)-u*2)
    return new Raycaster(start,new Vector3(-v,0,u),0,1.4).intersectObject(group,true).length>0
  }
  for(const t of [.14,.37,.63,.86]){
    assert.ok(!projects(1,t,5))
    for(const h of [5,7.85,10.7])assert.ok(projects(2,t,h),t+' at '+h)
  }
  if(!lod){
    assert.ok(projects(2,.22,6.12))
    assert.ok(!projects(2,.78,6.12))
  }
  group.traverse((m:Mesh)=>m.geometry?.dispose())
})
