import assert from 'node:assert/strict'
import test from 'node:test'
import {BoxGeometry,InstancedMesh,Matrix4,MeshBasicMaterial,Scene} from 'three'
import {drawPlay} from '../src/detailPlay.ts'
import {Player} from '../src/motion.ts'
import {Swing} from '../src/swing.ts'
import type {Batch} from '../src/street.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld

test('every suspended seat and both board ends have moving hardware at both visible detail levels',()=>{
  for(const lod of [0,1]){
    const rigs=new Set<Swing>()
    function record(){if(batch.swing)rigs.add(batch.swing)}
    const batch={stamp:record,block:record,rod:record,shadow(){}} as unknown as Batch
    let seats=0
    for(const plot of world.city.details!){
      if(plot.kind!=='playground'||!plot.play)continue
      rigs.clear()
      drawPlay(batch,plot,world.height,lod)
      const expected=plot.play.reduce((n,u)=>n+(u.kind==='swing'?u.length>2.24?2:1:u.kind==='seesaw'?2:0),0)
      assert.equal([...rigs].flatMap(r=>r.seats).length,expected,plot.id)
      assert.equal(batch.swing,undefined)
      seats+=expected
      for(const rig of rigs){
        const [a,b]=rig.seats
        rig.step(.4,1)
        if(b)assert.ok((a.y-a.rest.y)*(b.y-b.rest.y)<0)
        else assert.ok(a.y>a.rest.y)
      }
    }
    assert.ok(seats>10)
    rigs.clear()
    drawPlay(batch,{kind:'playground',id:'generic',p:[[0,0],[20,0],[20,16],[0,16]]},()=>0,lod)
    assert.equal(rigs.size,2)
  }
})

test('a mounted seat carries its rider, restores its matrix and avoids blocked exits',()=>{
  const player=new Player(world),x=552.44,z=503.16,y=world.ground(x,z)
  player.x=x;player.y=y;player.z=z+1
  const rig=new Swing(x,y+2.29,z,0).seat(x,y+.536,z,Math.PI)
  const mesh=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial(),2)
  const rest=new Matrix4().makeTranslation(x,y+.536,z)
  rig.bind(mesh,1,rest)
  assert.equal(player.offeredSwing(),undefined)
  new Scene().add(mesh)
  assert.ok(player.sit(player.offeredSwing()!))
  for(let i=0;i<65;i++)player.tick(.01,1,0,false,false,false)
  rig.draw()
  const m=new Matrix4()
  mesh.getMatrixAt(1,m)
  assert.ok(Math.abs(player.z-z)>.5)
  assert.ok(Math.abs(player.z-m.elements[14])<.001)
  assert.ok(Math.abs(player.seat!.y-m.elements[13])<.001)
  mesh.getMatrixAt(0,m)
  assert.ok(m.equals(new Matrix4()))
  player.free=()=>false
  assert.equal(player.stand(),false)
  player.free=(_,v)=>v<z-.7
  assert.ok(player.stand())
  assert.ok(player.z<z-.7)
  mesh.getMatrixAt(1,m)
  assert.ok(Math.abs(m.elements[14]-z)<.001)
  assert.equal(player.seat,undefined)
})
