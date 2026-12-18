import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera} from 'three'
import {World} from '../src/geography.ts'
import {firstPerson,followCamera} from '../src/followCamera.ts'
import {Player} from '../src/motion.ts'
import {activeTransport,transports} from '../src/transport.ts'
import type {Trip} from '../src/passenger.ts'

// Walking is always first person and driving is always the chase camera.
const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
const home=world.city.places[0]
function rig(){
  const cam=new PerspectiveCamera(),follow=followCamera(cam),p=new Player(world)
  p.place(home)
  return {cam,follow,p}
}
// Eye level sits on the player. The chase camera stands well behind the car.
function assertFirst(cam:PerspectiveCamera,p:Player,hidden:boolean,label:string){
  assert.ok(hidden,label+': own body hidden')
  assert.equal(cam.position.x,p.x,label)
  assert.equal(cam.position.z,p.z,label)
  assert.ok(Math.abs(cam.position.y-p.y-1.64)<1e-9,label+': eye height')
}
function assertChase(cam:PerspectiveCamera,p:Player,hidden:boolean,label:string){
  assert.ok(!hidden,label+': car visible')
  const back=-(Math.sin(p.yaw)*(cam.position.x-p.x)-Math.cos(p.yaw)*(cam.position.z-p.z))
  assert.ok(back>2.15,label+': camera behind the car, '+back)
  assert.ok(cam.position.y>p.y+1.05,label+': raised boom')
}

test('the rule depends only on driving, transit and fixed views',()=>{
  assert.equal(firstPerson({drive:false}),true)
  assert.equal(firstPerson({drive:true}),false)
  assert.equal(firstPerson({drive:false,trip:{} as Trip}),true)
  assert.equal(firstPerson({drive:true},true),true)
  assert.equal(firstPerson({drive:false},false),true,'no fixed view still walks at eye level')
})

test('walking resolves to eye level whatever the look, pace or location',()=>{
  const {cam,follow,p}=rig()
  for(const [pitch,view,speed,rear] of [[0,0,0,false],[-1.37,0,1.86,true],[1.41,.8,4.6,false],[.07,-2,0,true]] as const){
    Object.assign(p,{pitch,view,speed,rear})
    assertFirst(cam,p,follow(p,false,1/60),'pitch '+pitch)
    assert.ok(Math.abs(cam.rotation.x-pitch)<1e-9,'mouse pitch applies directly')
  }
  // Mouse yaw turns the walker's own heading with no lag.
  p.yaw=1.2;p.view=0
  follow(p,false,1/60)
  assert.ok(Math.abs(cam.rotation.y+1.2)<1e-9)
})

test('driving resolves to the chase camera behind the car',()=>{
  const {cam,follow,p}=rig()
  assert.ok(p.toggle())
  for(const speed of [0,10,-5,30]){
    p.speed=speed
    assertChase(cam,p,follow(p,false,1/60),'speed '+speed)
  }
})

test('every switch between car and foot lands in the matching view',()=>{
  const {cam,follow,p}=rig()
  assertFirst(cam,p,follow(p,false),'spawn on foot')
  for(let round=0;round<3;round++){
    assert.ok(p.toggle(),'E into the car');p.speed=0
    assertChase(cam,p,follow(p,false,1/60),'car '+round)
    assert.ok(p.toggle(),'E out of the car')
    assertFirst(cam,p,follow(p,false,1/60),'foot '+round)
  }
  // The opening spawn starts in the car; a teleport or R lands on foot.
  assert.ok(p.toggle('opening'))
  assertChase(cam,p,follow(p,false),'opening spawn')
  assert.ok(p.recover(),'X recovers the car')
  assertChase(cam,p,follow(p,false),'recovered car')
  p.place(world.city.places[1])
  assertFirst(cam,p,follow(p,false),'map teleport')
  p.place(home)
  assertFirst(cam,p,follow(p,false),'home')
})

test('the transport chooser cards map to the matching view',()=>{
  const list=transports(['VAZ-2101','ZAZ-968','Tavria']),{cam,follow,p}=rig()
  assert.equal(list[activeTransport(list,p)].kind,'foot')
  assertFirst(cam,p,follow(p,false),'foot card')
  p.model=2
  assert.ok(p.toggle())
  assert.equal(list[activeTransport(list,p)].model,2)
  assertChase(cam,p,follow(p,false),'car card')
  // A swap on the road keeps driving and the chase camera.
  p.model=0
  assertChase(cam,p,follow(p,false),'swapped car')
})

test('stale camera preferences and the old C key cannot change the view',()=>{
  const stale=new Map([['zp-camera','third'],['zp-view','first'],['camera','3rd']])
  const storage={getItem:(k:string)=>stale.get(k)??null,setItem:(k:string,v:string)=>{stale.set(k,v)}}
  Object.assign(globalThis,{localStorage:storage})
  try{
    const {cam,follow,p}=rig()
    // Simulate a legacy toggle that leaves an unknown flag on the player.
    Object.assign(p,{third:true,camera:'third',firstPerson:false})
    assertFirst(cam,p,follow(p,false),'walk ignores stale third person')
    assert.ok(p.toggle())
    Object.assign(p,{third:false,camera:'first',firstPerson:true})
    assertChase(cam,p,follow(p,false),'drive ignores stale first person')
  }finally{
    delete (globalThis as {localStorage?:unknown}).localStorage
  }
})

test('a transit ride stays at eye level and getting off keeps first person',()=>{
  const {cam,follow,p}=rig()
  p.trip={} as Trip
  assertFirst(cam,p,follow(p,false),'riding')
  p.trip=undefined
  assertFirst(cam,p,follow(p,false),'off the bus')
})
