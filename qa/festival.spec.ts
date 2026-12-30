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

test('each sculpted face samples its own half of the portrait sheet',async()=>{
  const {portrait}=await import('../src/newYear/hostFaces.ts')
  for(const old of [true,false]){
    const head=portrait(old)
    const {position,normal,uv,color}=head.attributes
    assert.equal(color.count,position.count)
    head.computeBoundingBox()
    assert.ok(head.boundingBox!.min.y<1.48,'neck must extend inside the scarf')
    // A triangle spanning both temples paints a strip of face behind the ear.
    const index=head.index!
    for(let i=0;i<index.count;i+=3){
      const u=[0,1,2].map(j=>uv.getX(index.getX(i+j)))
      assert.ok(Math.max(...u)-Math.min(...u)<.12)
    }
    let nose=0
    for(let i=0;i<uv.count;i++){
      assert.ok(uv.getX(i)>(old?0:.5)&&uv.getX(i)<(old?.5:1))
      assert.ok(uv.getY(i)>0&&uv.getY(i)<1)
      if(position.getZ(i)>position.getZ(nose))nose=i
    }
    assert.ok(position.getZ(nose)>.17&&normal.getZ(nose)>.9)
  }
})

test('beard and plaits stay in their atlas panels with fewer flyaways on phones',async()=>{
  const {hair}=await import('../src/newYear/hostHair.ts')
  for(const old of [true,false]){
    const full=hair(old,false),phone=hair(old,true)
    assert.ok(phone.index!.count<full.index!.count)
    for(const g of [full,phone]){
      const {uv,position}=g.attributes
      assert.ok(position.array.every(Number.isFinite))
      for(let i=0;i<uv.count;i++){
        const x=uv.getX(i),y=uv.getY(i)
        assert.ok(old?x>0&&x<410/768:x>412/768&&x<1)
        assert.ok(y>0&&y<1)
      }
    }
  }
})

test('the fitted plaits replace the temporary weave and stay on both shoulders',async()=>{
  const {readFileSync}=await import('node:fs')
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  const {Mesh}=await import('three')
  const {hair}=await import('../src/newYear/hostHair.ts')
  const bytes=readFileSync('assets/festive-braids.glb')
  const {scene}=await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer,'')
  const plaits=scene.children[0]
  assert.ok(plaits instanceof Mesh)
  const g=plaits.geometry
  g.computeBoundingBox()
  assert.ok(g.boundingBox.min.x<-.1&&g.boundingBox.max.x>.1)
  assert.ok(g.boundingBox.min.y>1.1&&g.boundingBox.max.y<1.49)
  for(const mobile of [true,false]){
    const fitted=hair(false,mobile,g),fallback=hair(false,mobile)
    assert.ok(fitted.index!.count<fallback.index!.count+g.index.count)
    assert.ok(fitted.index!.count>g.index.count)
    const {uv,position}=fitted.attributes
    for(let i=position.count-g.attributes.position.count;i<position.count;i++){
      assert.ok(uv.getX(i)>.54&&uv.getX(i)<.82)
      assert.ok(uv.getY(i)>0&&uv.getY(i)<1)
    }
  }
})
