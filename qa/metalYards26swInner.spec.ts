import assert from 'node:assert/strict'
import {test} from 'node:test'
import {inArea,isDrive} from '../src/geography.ts'
import {zlataAt,zlataBarriers,zlataCanopyPosts,zlataFence,zlataGate,zlataHouse,zlataPath} from '../src/zlataYardPlan.ts'
import type {Building,Point,Road} from '../src/types.ts'
import {buildBuildings,player,world} from './passageGeometry.mjs'

test('the hotel court has its own paver approach from the canopy to the stone posts',()=>{
  assert.ok(world.city.areas.some((a:{id?:number})=>a.id===zlataPath.id))
  for(const [u,d] of [[0,.65],[0,2.5],[0,5],[.45,7],[1.25,10],[2.1,14],[2.7,17.2]]){
    const p=zlataAt(u,d)
    assert.ok(inArea(...p,zlataPath),p.join(', '))
    assert.ok(player.free(...p,false),p.join(', '))
  }
})

test('posts and fence share the actual courtyard collision index',()=>{
  for(const p of [...zlataCanopyPosts,...zlataGate]){
    assert.ok(player.obstacle(...p,.1))
  }
  const fence=zlataFence[1]
  assert.ok(player.obstacle(...fence,.12))
  const barriers:number[]=[]
  zlataBarriers((_,__,radius)=>barriers.push(radius))
  assert.equal(barriers.length,13)
})

test('the projecting arch keeps its curved profile at all three building levels',()=>{
  const house:Building=world.city.buildings.find((b:Building)=>b.id===zlataHouse)!
  const origin=zlataAt(0,0),tip=zlataAt(0,1),height=world.height(...origin)
  const nx=tip[0]-origin[0],nz=tip[1]-origin[1]
  for(const lod of [0,1,2] as const){
    const model=buildBuildings([house],world.height,lod,world.doors)
    const eave:number[]=[]
    for(const mesh of model.children){
      const points=mesh.geometry?.getAttribute('position')
      if(!points)continue
      for(let i=0;i<points.count;i++){
        const d=(points.getX(i)-origin[0])*nx+(points.getZ(i)-origin[1])*nz
        const y=points.getY(i)-height
        if(Math.abs(d-2.66)<.025&&y>2.49&&y<3.12)eave.push(y)
      }
    }
    assert.ok(Math.min(...eave)<2.65&&Math.max(...eave)>3.05,`lod ${lod}: ${eave.length} eave vertices`)
  }
})

test('the three loops retain clear mapped walking and service lines',()=>{
  const ids=[515668641,515668642,515668643,515668644,515668645,37136005,37136006,133033993,133033995,
    384838889,487967963,162818968,130114083,170515751,486919996,954832224,954832225]
  for(const id of ids){
    const road:Road=world.city.roads.find((r:Road)=>r.id===id)!
    assert.ok(road,String(id))
    for(let i=1;i<road.p.length;i++){
      const [x,z]=road.p[i-1],[u,v]=road.p[i],dx=u-x,dz=v-z
      const count=Math.ceil(Math.hypot(dx,dz)/.5),yaw=Math.atan2(dx,-dz)
      for(let k=0;k<=count;k++){
        const p:Point=[x+dx*k/count,z+dz*k/count]
        assert.ok(player.free(...p,false),`walk ${id} ${p}`)
        if(isDrive(road))for(const heading of [yaw,yaw+Math.PI]){
          assert.ok(player.free(...p,true,heading,true),`drive ${id} ${p}`)
        }
      }
    }
  }
})
