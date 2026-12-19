import assert from 'node:assert/strict'
import {test} from 'node:test'
import {academy226,academyDoors,academyFrame,academyRack,academyStreetFixtures} from '../src/academy226Plan.ts'
import type {Building,Point,Road} from '../src/types.ts'
import {buildBuildings,player,world} from './passageGeometry.mjs'

const academy:Building=world.city.buildings.find((b:Building)=>b.id===academy226)!

test('the photographed steps and both sidewalk entries stay free of parking and campus fencing',()=>{
  const {at}=academyFrame(academy,academyDoors[0])
  assert.ok(world.ground(...at(0,.62))>world.height(...at(0,.62))+.37)
  assert.ok(world.ground(...at(0,1.12))<world.ground(...at(0,.62)))
  for(const door of academyDoors){
    const {at}=academyFrame(academy,door)
    for(let d=.55;d<=(door.kind==='trehub'||door.kind==='dobro'?9:4);d+=.2){
      assert.ok(player.free(...at(0,d),false),`edge ${door.edge} at ${d} m`)
    }
  }
  for(const p of academyStreetFixtures(academy).pots)assert.ok(player.obstacle(...p,.11))
  assert.ok(world.city.details.some((d:{id:string})=>d.id===academyRack))
})

test('the four plan doors and the sports exit stay at their fitted positions through LOD changes',()=>{
  const frames=academyDoors.slice(2).map(door=>({door,...academyFrame(academy,door)}))
  for(const lod of [0,1,2] as const){
    const model=buildBuildings([academy],world.height,lod,world.doors)
    for(const {door,p,yaw} of frames){
      let matched=false
      const floor=world.height(...p),c=Math.cos(yaw),s=Math.sin(yaw)
      for(const mesh of model.children){
        const points=mesh.geometry?.getAttribute('position')
        if(!points)continue
        for(let i=0;i<points.count&&!matched;i++){
          const dx=points.getX(i)-p[0],dz=points.getZ(i)-p[1]
          const lateral=dx*c-dz*s,depth=-dx*s-dz*c
          const up=points.getY(i)-floor
          if(Math.abs(Math.abs(lateral)-door.width/2)<.012&&Math.abs(depth-.085)<.01&&Math.abs(up-2.215)<.016){
            matched=true
          }
        }
      }
      assert.ok(matched,`LOD ${lod} edge ${door.edge}`)
    }
  }
})

test('cars can use the access between the low wing and the academy in both directions',()=>{
  const road:Road=world.city.roads.find((r:Road)=>r.id===162960851)!
  assert.ok(road)
  for(let i=1;i<road.p.length;i++){
    const [x,z]=road.p[i-1],[u,v]=road.p[i],dx=u-x,dz=v-z
    const count=Math.ceil(Math.hypot(dx,dz)/.25),yaw=Math.atan2(dx,-dz)
    for(let j=0;j<=count;j++){
      const p:Point=[x+dx*j/count,z+dz*j/count]
      for(const heading of [yaw,yaw+Math.PI])assert.ok(player.free(...p,true,heading,true),p.join(', '))
    }
  }
})
