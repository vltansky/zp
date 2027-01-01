import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {closest,enamelOf,fleetTwin,guestLimit,crowdRoom,fullPeers,guestWalker,poseCar,standInCar,walkGuest} from '../src/peerCrowd.ts'
import {pedestrianLimit} from '../src/footTraffic.ts'
import {riseDuration} from '../src/stride.ts'
import {features,haircut} from '../src/portrait.ts'

// One frame: offers every player, then admits the nearest.
function frame(set:ReturnType<typeof closest<string>>,at:Record<string,number>){
  set.reset()
  for(const [name,metres] of Object.entries(at))set.offer(name,metres*metres)
  set.settle()
  return Object.keys(at).filter(name=>set.has(name)).sort()
}
function settled(set:ReturnType<typeof closest<string>>,at:Record<string,number>){
  let out:string[]=[]
  for(let i=0;i<10;i++)out=frame(set,at)
  return out
}

test('only the nearest players are drawn in full, whatever the size of the crowd',()=>{
  const at=Object.fromEntries(Array.from({length:300},(_,i)=>['p'+i,300-i]))
  assert.deepEqual(settled(closest<string>(4),at),['p296','p297','p298','p299'])
  assert.deepEqual(settled(closest<string>(4),{a:9,b:1}),['a','b'])
})

test('two players at about the same distance do not swap back and forth',()=>{
  const set=closest<string>(1)
  assert.deepEqual(settled(set,{a:20,b:21}),['a'])
  for(let i=0;i<50;i++)assert.deepEqual(frame(set,{a:20+i%2*2,b:21-i%2*2}),['a'])
  assert.deepEqual(settled(set,{a:20,b:12}),['b'])
  assert.deepEqual(settled(set,{b:12}),['b'])
})

test('a car is cloned for one newcomer a frame, and a leaver frees the place',()=>{
  const set=closest<string>(4),at={a:1,b:2,c:3,d:4,e:5}
  assert.deepEqual([1,2,3,4,4].map(()=>frame(set,at).length),[1,2,3,4,4])
  assert.deepEqual(settled(set,{b:2,c:3,d:4,e:5}),['b','c','d','e'])
  assert.deepEqual(settled(set,{}),[])
})

test('without a limit everybody is drawn in full at once',()=>{
  const set=closest<string>(Infinity)
  assert.deepEqual(frame(set,{a:1,b:2,c:90}),['a','b','c'])
})

test('a computer draws six players in full and has room for the rest',()=>{
  assert.equal(fullPeers,6)
  assert.equal(guestLimit,96)
  assert.equal(crowdRoom,pedestrianLimit+guestLimit)
})

test('every car a player can drive has a shape in the traffic fleet',()=>{
  for(let model=0;model<7;model++){
    const id=fleetTwin(model)
    // The fleet has no 965 and no Lanos: see fleetSteps in movingCars.ts.
    assert.ok(id>=0&&id!==8&&id!==9,'model '+model)
  }
})

test('a stand-in keeps the enamel of the car it replaces',()=>{
  const body=(name:string,color:number,data={})=>{
    const m=new T.MeshStandardMaterial({color,name})
    Object.assign(m.userData,data)
    return new T.Group().add(new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({name:'Windows'})),new T.Mesh(new T.BoxGeometry(),m))
  }
  assert.equal(enamelOf(body('CarBody',0x336699)).getHex(),0x336699)
  assert.deepEqual(enamelOf(body('atlas',0xffffff,{enamel:[.1,.2,.3]})).toArray(),[.1,.2,.3])
})

test('a stand-in walker looks like the same man every time',()=>{
  const w=guestWalker(),f=features(w.seed)
  assert.equal(haircut(w.seed),'short01')
  assert.ok(f.tile>=4)
  assert.equal(w.jersey,0)
  assert.ok((w.seed>>>13)%5&&(w.seed>>>6)%6,'no glasses or backpack')
})

test('a stand-in car faces and leans as the car it replaces',()=>{
  const body=new T.Object3D()
  body.position.set(10,2,-5)
  body.rotation.set(.1,-.7,.05,'YXZ')
  body.updateMatrixWorld()
  const car=standInCar(1,new T.Color())
  poseCar(car,body,0,0)
  const nose=new T.Vector3(1,.5,0).applyMatrix4(car.pose),same=new T.Vector3(0,.5,-1).applyMatrix4(body.matrixWorld)
  assert.ok(nose.distanceTo(same)<1e-6)
})

test('a stand-in walks by the metres of its player and sits without getting up',()=>{
  const w=guestWalker(),body=new T.Object3D()
  for(let i=0;i<60;i++)walkGuest(w,body,1/60,0,-1.4/60,false)
  assert.ok(w.blend>.9)
  assert.ok(Math.abs(w.phase-1.4%w.stride.length)<1e-6)
  const {phase}=w
  for(let i=0;i<900;i++){
    walkGuest(w,body,1/60,0,0,true)
    assert.ok(w.waiting!>riseDuration)
  }
  assert.equal(w.phase,phase)
  assert.ok(w.blend<.01)
})
