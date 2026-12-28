import assert from 'node:assert/strict'
import test from 'node:test'
import {BoxGeometry,InstancedMesh,Matrix4,MeshBasicMaterial,Scene} from 'three'
import {drawPlay} from '../src/detailPlay.ts'
import {Player} from '../src/motion.ts'
import {coastSwings,Swing} from '../src/swing.ts'
import type {Batch} from '../src/street.ts'
import {playSites} from '../src/labourParkMemory.ts'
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
      const expected=plot.play.reduce((n,u)=>n+(u.kind==='swing'?u.length>2.24?2:1:u.kind==='seesaw'?2:u.kind==='roundabout'?6:0),0)
      assert.equal([...rigs].flatMap(r=>r.seats).length,expected,plot.id)
      assert.equal(batch.swing,undefined)
      seats+=expected
      for(const rig of rigs){
        const [a,b]=rig.seats
        if(rig.kind==='disc'){
          for(const seat of rig.seats){
            const {x,z}=rig.pivot,r=Math.hypot(seat.x-x,seat.z-z)
            // Every place faces the post.
            assert.ok(Math.hypot(seat.x+r*Math.sin(seat.yaw)-x,seat.z-r*Math.cos(seat.yaw)-z)<.3)
          }
          const x=a.x,z=a.z
          rig.step(.4,1)
          assert.ok(Math.hypot(a.x-x,a.z-z)>.05)
          assert.equal(a.y,a.rest.y)
          continue
        }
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

test('a turning disc carries the rider and the view, lets them off beside it and runs down',()=>{
  for(const [site,r,rise] of [['roundabout',1.14,.88],['carousel',.76,.515]] as const){
    const player=new Player(world),[x,z]=playSites[site],y=world.ground(x,z)
    const rig=new Swing(x,y,z,0,'disc')
    for(let i=0;i<4;i++)rig.place(i*Math.PI/2,r,y+rise)
    const mesh=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial(),1),rest=new Matrix4()
    rig.bind(mesh,0,rest)
    new Scene().add(mesh)
    player.x=x+2.2;player.y=y;player.z=z
    const seat=player.offeredSwing()
    assert.ok(seat,site)
    assert.ok(player.sit(seat))
    const yaw=player.yaw
    let turned=0,last=seat.yaw
    for(let i=0;i<300;i++){player.tick(.01,1,0,false,false,false);turned+=last-seat.yaw;last=seat.yaw}
    assert.ok(turned>3,'turned '+turned)
    assert.ok(Math.abs(yaw-turned-player.yaw)<1e-6)
    assert.ok(Math.abs(Math.hypot(player.x-x,player.z-z)-r)<1e-6)
    // Back pushes the other way.
    for(let i=0;i<400;i++)player.tick(.01,-1,0,false,false,false)
    const back=seat.yaw
    player.tick(.01,-1,0,false,false,false)
    assert.ok(seat.yaw>back)
    // The spot where the rider got on is taken, so another side has to do.
    player.free=(u,v)=>Math.hypot(u-x-2.2,v-z)>.5
    assert.ok(player.stand(),site+' has room to get off')
    assert.ok(player.free(player.x,player.z))
    assert.ok(Math.hypot(player.x-x,player.z-z)>r+.6)
    const empty=seat.yaw
    coastSwings(.1)
    assert.notEqual(seat.yaw,empty)
    for(let i=0;i<200;i++)coastSwings(.1)
    const still=seat.yaw
    coastSwings(.1)
    assert.equal(seat.yaw,still)
  }
})

test('a held push settles, pumping with each stroke can carry the rider over the bar',()=>{
  for(const yaw of [0,Math.PI]){
    const rig=new Swing(0,2.25,0,0).seat(0,.5,0,yaw)
    const stroke=(push:number,n:number)=>{for(let i=0;i<n;i++)rig.step(.01,push)}
    stroke(0,100)
    assert.equal(rig.angle,0)
    stroke(.5,65)
    const weak=Math.abs(rig.angle)
    rig.reset()
    stroke(1,65)
    assert.ok(rig.angle*Math.cos(yaw)>weak*1.9)
    stroke(1,500)
    assert.ok(Math.abs(rig.angle)<1)
    rig.reset()
    stroke(1,60)
    stroke(-1,20)
    const braking=Math.abs(rig.angle)
    rig.reset()
    stroke(1,60)
    stroke(0,20)
    assert.ok(Math.abs(rig.angle)>braking)
    for(const sign of [-1,1]){
      rig.reset()
      let push=sign
      for(let i=0;i<1000&&Math.abs(rig.angle)<2*Math.PI;i++){
        const before=rig.angle
        rig.step(.01,push)
        if((rig.angle-before)*push*Math.cos(yaw)<0)push=-push
      }
      assert.ok(Math.abs(rig.angle)>=2*Math.PI)
      rig.reset()
      stroke(0,100)
      assert.equal(rig.angle,0)
    }
  }
})
