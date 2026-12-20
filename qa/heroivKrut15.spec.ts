import assert from 'node:assert/strict'
import {test} from 'node:test'
import {world,buildBuildings,player} from './passageGeometry.mjs'
import {yardPlan} from '../src/yardPlan.ts'
import {yardGames} from '../src/yardGames.ts'
import {noHangingFrames} from '../src/places/entrances/heroivKrut15.ts'
import type {Building} from '../src/types.ts'

const house=world.city.buildings.find((b:Building)=>b.id===312042783)
test('Heroiv Krut 1/5 keeps the end entrance clear of both hanging equipment generators',()=>{
  const excluded=[]
  for(const b of world.city.buildings)for(const d of world.doors.get(b)??[]){
    if(d.to&&noHangingFrames(d.p))excluded.push(b.id)
  }
  assert.deepEqual(excluded,[house.id])
  const page=world.near(6,-311)
  const hanging=yardPlan(world,page).filter(o=>o.kind!=='bins').map(o=>[o.x,o.z])
  for(const o of yardGames(world,page))if(o.kind==='rug')hanging.push(o.p)
  assert.ok(!hanging.some(([x,z])=>Math.hypot(x-5.95,z+310.68)<13))
})

test('all four Krut 1/5 entrances have matching walkable concrete steps at every LOD',()=>{
  const doors=world.doors.get(house)
  assert.equal(doors.length,4)
  for(const lod of [0,1,2]){
    const group=buildBuildings([house],world.height,lod,world.doors)
    for(const {p:[x,z]} of doors){
      const a=world.approaches.find((a:{x:number;z:number})=>Math.hypot(a.x-x,a.z-z)<.01)
      assert.ok(a)
      for(let i=0;i<3;i++){
        const d=1.16+i*.34,y=a.floor-.15*i
        const px=x-a.v*(d-.1),pz=z+a.u*(d-.1)
        assert.ok(player.free(px,pz,false))
        assert.ok(Math.abs(world.ground(px,pz)-y)<.01)
        let found=false
        for(const mesh of group.children){
          if(!mesh.isMesh)continue
          const buf=mesh.geometry.attributes.position.array
          for(let j=0;j<buf.length;j+=3){
            const dx=buf[j]-x,dz=buf[j+2]-z
            if(Math.abs(buf[j+1]-y)<.002&&Math.abs(dz*a.u-dx*a.v-d)<.002&&Math.abs(Math.abs(dx*a.u+dz*a.v)-1.12)<.002)found=true
          }
        }
        assert.ok(found,`LOD ${lod}, door ${x}, step ${i}`)
      }
    }
  }
})
