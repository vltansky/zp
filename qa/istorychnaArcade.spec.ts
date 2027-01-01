import assert from 'node:assert/strict'
import test from 'node:test'
import {arcade,plan} from '../src/places/entrances/istorychnaArcade.ts'
import {roofTop} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings,player,world} from './passageGeometry.mjs'

test('both Istorychna drives reach their service lanes under the same roof',()=>{
  const b=world.city.buildings.find(b=>b.id===arcade)!
  const {at,u,v}=plan(b.p),yaw=Math.atan2(v,u)
  const room=world.rooms.get(b)!
  for(const id of [530772034,530772035]){
    const [x,z]=world.city.roads.find(r=>r.id===id)!.p[0]
    const s=(x-b.p[2][0])*u+(z-b.p[2][1])*v
    for(let d=-16;d<=18;d+=.5){
      const [X,Z]=at(s,d)
      player.y=world.ground(X,Z)
      for(const drive of [false,true])assert.ok(player.free(X,Z,drive,yaw,true),[id,d,drive].join())
      if(d>0&&d<13)assert.ok(room.ceiling(X,Z)!-player.y>3)
    }
  }
})

test('the covered walk keeps solid piers and a reachable door behind the arcade',()=>{
  const {world:w}=packedWorld,b=w.city.buildings.find(b=>b.id===arcade)!
  const {posts,at,length}=plan(b.p)
  assert.equal(roofTop(w,b).style.levels,1)
  for(let s=.6;s<length;s+=.4)assert.ok(!w.wall(...at(s,1.5),.32,undefined,true))
  for(const s of posts)assert.ok(w.wall(...at(s,.2),.32,undefined,true))
  assert.ok(w.wall(...at(7,4),.32,undefined,true))
  const mesh=buildBuildings([b],w.height,0)
  const doors=mesh.userData.doors
  assert.equal(doors.length,1)
  const {x,z,nx,nz}=doors[0]
  assert.ok(!w.wall(x+nx,z+nz,.32,undefined,true))
  assert.ok(w.wall(x-nx,z-nz,.32,undefined,true))
  mesh.traverse(o=>{if('geometry' in o)o.geometry.dispose()})
})
