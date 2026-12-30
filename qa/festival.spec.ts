import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Matrix4} from 'three'
import {claimGift,openGift,readGift,partyFields,festSeat} from '../src/newYear/gifts.ts'
import {kyivMidnight} from '../src/newYear/showPlan.ts'
import {decode} from '../src/cityWire.ts'
import {readRide} from '../src/sharedRide.ts'
import {snowScene} from '../src/pastimes/snowScene.ts'

test('the daily parcel survives reload, resets at Kyiv midnight and fills the collection before repeats',()=>{
  const sealed=claimGift(readGift(null),kyivMidnight-1000,.4)
  assert.equal(claimGift(sealed,kyivMidnight,.8),sealed)
  let g=openGift(readGift(JSON.stringify(sealed)))
  assert.equal(g.prize,1)
  assert.equal(claimGift(g,kyivMidnight-1,.8),g)
  for(let i=0;i<3;i++)g=openGift(claimGift(g,kyivMidnight+i*86400000,.4))
  assert.equal(g.collection,15)
  assert.equal(openGift(g),g)
})

test('the sparkler and hat share a standing pose through the existing relay',()=>{
  const p=decode(JSON.stringify({type:'pose',seq:1,x:2172,y:40,z:1299,yaw:0,model:-1,jump:false,...partyFields(3,true)}))
  assert.ok(p?.type==='pose')
  const actor=readRide(p)
  assert.equal(actor.seat,festSeat)
  assert.equal(actor.sip,3)
  assert.equal(actor.cheer,1)
  assert.ok(!actor.ride&&!actor.hull)
  assert.equal(partyFields(0,false),undefined)
})

test('snow follows a turning vehicle and melts',()=>{
  const scene=snowScene(),car={x:0,y:0,z:0,yaw:0},m=new Matrix4()
  scene.hit({what:'car',x:1,y:1,z:0,nx:1,ny:0,nz:0,speed:16},0,()=>car)
  car.x=2;car.yaw=Math.PI/2
  scene.frame(.1,[])
  scene.mesh.getMatrixAt(0,m)
  assert.deepEqual(m.elements.slice(12,15),[2,1,1])
  scene.frame(10,[])
  assert.equal(scene.mesh.count,0)
})

test('a nearby peer receives the sparkler, snowball and empty hand in order',async()=>{
  const {City}=await import('../relay/city.js')
  const city=new City(null,{CHAT:'off'})
  const seen:number[]=[]
  function join(name:string,x:number){
    const socket={send(raw:string){
      if(name==='B')for(const peer of JSON.parse(raw).list)seen.push(peer.seat??-1)
    }}
    city.peers.set(socket,{name,frames:[],moves:[],seq:0,last:Date.now(),pose:{x,z:1299}})
    return socket
  }
  const a=join('A',2172)
  join('B',2174)
  let seq=0
  for(const fields of [partyFields(2,true),{seat:2501,sip:2,cheer:45},partyFields(0,false)]){
    city.receive(a,JSON.stringify({type:'pose',seq:++seq,x:2172,y:40,z:1299,yaw:0,model:-1,jump:false,...fields}))
    city.flush()
  }
  assert.deepEqual(seen,[festSeat,2501,-1])
})

test('both seasonal crowds supply the intended host faces regardless of scan order',async()=>{
  const {hostFaces,shareFace}=await import('../src/newYear/hostFaces.ts')
  const {BufferGeometry,Texture}=await import('three')
  for(const [man,woman] of [['HSR0040-Body-086','HSR0081-Body-020'],['HSR0040-Body-012~HSR0040-Body-086','HSR0081-Body-004']]){
    hostFaces.clear()
    const male=new Texture(),female=new Texture(),other=new Texture()
    shareFace(man,new BufferGeometry(),male)
    shareFace(woman,new BufferGeometry(),female)
    shareFace('HSR0042-Body-011',new BufferGeometry(),other)
    shareFace('HSR0112-Body-062',new BufferGeometry(),other)
    assert.equal(hostFaces.get(true)?.map,male)
    assert.equal(hostFaces.get(false)?.map,female)
  }
  hostFaces.clear()
})
