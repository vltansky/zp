import {packedWorld} from './packedWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cafeSeats,seatAtPose,wireSeats} from '../src/cafeSeats.ts'
import {decode,type Pose} from '../src/cityWire.ts'
import {createCraft,type PeerCraft} from '../src/craft.ts'
import {Player} from '../src/motion.ts'
import {colours} from '../src/carPaint.ts'
import {aboard,carFields,code,follow,hullFields,nearestLift,places,readRide,seatFields,type Hull,type Rider,type Seat} from '../src/sharedRide.ts'

const {world:w}=packedWorld
const foot:Pose={type:'pose',seq:1,x:0,y:80,z:0,yaw:0,model:-1,jump:false}
// The relay re-reads every pose with this function and drops what it does not know.
const relayed=(p:Pose)=>readRide(decode(JSON.stringify(p)) as Pose)
const serial=(name:string)=>Number(/\d+$/.exec(name)![0])
const before=(a:string,b:string)=>serial(a)<serial(b)
const driving=(over:Partial<Rider>={}):Rider=>({...foot,model:2,...over})
const riding=(driver:string,place:number):Rider=>({...foot,ride:{code:code(driver),place}})

test('a passenger seat and a helicopter pass the relay that is already running',()=>{
  for(const name of ['Гість 1','Гість 1000','Гість 734512','Вкладка 00ff31a7'])for(let place=1;place<=8;place++)
    assert.deepEqual(relayed({...foot,...seatFields({code:code(name),place})}).ride,{code:code(name),place})
  const hull:Hull={kind:'heli',index:6,landed:false,pitch:-.21,roll:.43,power:1}
  const back=relayed({...foot,...hullFields(hull)}).hull!
  assert.deepEqual([back.kind,back.index,back.landed,back.power],['heli',6,false,1])
  assert.ok(Math.abs(back.pitch-hull.pitch)<.006&&Math.abs(back.roll-hull.roll)<.001)
  for(const m of createCraft(w).markers())assert.deepEqual(
    (({kind,index,landed})=>({kind,index,landed}))(relayed({...foot,...hullFields({...hull,kind:m.kind,index:m.index,landed:true})}).hull!),{kind:m.kind,index:m.index,landed:true})
})
test('a stork is seen by others, carries nobody and is told from every boat',()=>{
  const hull:Hull={kind:'stork',index:0,landed:false,pitch:-.7,roll:.9,power:1}
  const seen=relayed({...foot,...hullFields(hull)}),back=seen.hull!
  assert.deepEqual([back.kind,back.landed,back.power],['stork',false,1])
  assert.ok(Math.abs(back.pitch-hull.pitch)<.011&&Math.abs(back.roll-hull.roll)<.002)
  assert.equal(relayed({...foot,...hullFields({...hull,landed:true})}).hull!.landed,true)
  assert.equal(nearestLift(new Map([['Гість 1',{...seen,hull:{...back,landed:true}}]]),{x:0,y:80,z:0},()=>0),undefined)
  assert.ok(createCraft(w).markers().every(m=>m.index<128))
})
test('the ZAZ-965 and the Lanos pass a relay that knows five cars, and others stay what they are',()=>{
  for(const y of [80,79.99959,12.3456789,-3.0001,151.7])for(const model of [0,1,2,3,4,5,6]){
    const sent=carFields(model,y),back=relayed({...foot,...sent})
    assert.ok(sent.model<=4,'an older game has a car to draw')
    assert.equal(back.model,model)
    assert.ok(Math.abs(back.y-y)<.001)
  }
  assert.deepEqual(carFields(-1,80.1234567),{model:-1,y:80.1234567})
})
test('the colour of a car passes the running relay, and an older game still sees the same car',()=>{
  // The rule that games published before the colours use to tell the hidden cars.
  const before=(y:number)=>[[5,.41],[6,.73]].find(([,m])=>Math.abs(y*1000-Math.floor(y*1000)-m)<.001)?.[0]
  for(const y of [80,79.99959,12.3456789,-3.0001,151.7,0])for(let model=0;model<7;model++)for(let coat=0;coat<=colours.length;coat++){
    const sent=carFields(model,y,coat),back=relayed({...foot,...sent})
    assert.equal(back.model,model);assert.equal(back.coat??0,coat,model+' at '+y)
    assert.ok(Math.abs(back.y-y)<.001)
    if(model>3)assert.equal(before(sent.y)??4,model)
  }
  for(let i=0;i<2000;i++)assert.equal(relayed({...foot,model:i%4,y:80+Math.sin(i)}).coat,undefined,'a height is not a colour')
})
test('an older game takes neither for a chair, and real chairs and cars stay what they were',()=>{
  const chairs=wireSeats(cafeSeats(w))
  assert.ok(chairs.length<2048)
  for(const fields of [seatFields({code:5,place:1}),hullFields({kind:'boat',index:0,landed:false,pitch:0,roll:0,power:0})])
    assert.equal(seatAtPose(chairs,{...foot,...fields}),undefined)
  const chair={...foot,seat:12,sip:3,cheer:1}
  assert.deepEqual(relayed(chair),chair)
  assert.deepEqual(relayed(driving()),driving())
})
test('only a slow vehicle at arm’s length takes passengers, up to its seats',()=>{
  const bodies=new Map<string,Rider>([['Гість 1',driving()]])
  const at={x:1.6,y:80,z:0}
  assert.deepEqual(nearestLift(bodies,at,()=>0),{name:'Гість 1',kind:'car',place:1})
  assert.equal(nearestLift(bodies,at,()=>6),undefined)
  assert.equal(nearestLift(bodies,{x:6,y:80,z:0},()=>0),undefined)
  assert.equal(nearestLift(bodies,{...at,y:86},()=>0),undefined,'a car on the bridge overhead')
  bodies.set('Гість 2',riding('Гість 1',1))
  assert.equal(nearestLift(bodies,at,()=>0)!.place,2)
  for(let k=2;k<=places.car;k++)bodies.set('Гість '+(k+1),riding('Гість 1',k))
  assert.deepEqual(nearestLift(bodies,at,()=>0),{name:'Гість 1',kind:'car',place:undefined})
  const hull:Hull={kind:'heli',index:0,landed:false,pitch:0,roll:0,power:1}
  const sky=new Map<string,Rider>([['Гість 1',{...foot,hull}]])
  assert.equal(nearestLift(sky,at,()=>0),undefined,'a hovering helicopter')
  sky.set('Гість 1',{...foot,hull:{...hull,landed:true}})
  assert.equal(nearestLift(sky,at,()=>0)!.kind,'heli')
})

// Every passenger runs the same rules on what they can see.
function crew(names:string[],driver:string,kind:Seat['kind']='car'){
  const seats=names.map((self,i):Seat=>({name:driver,kind,place:i+1,self}))
  const world=new Map<string,Rider>([[driver,driving()],...names.map((n,i)=>[n,riding(driver,i+1)] as [string,Rider])])
  const step=(now:number,asleep:string[]=[])=>seats.map(s=>{
    if(asleep.includes(s.self)||!world.get(s.self)?.ride)return 'asleep'
    const view=new Map(world);view.delete(s.self)
    const next=follow(s,view,before,now)
    world.set(s.self,next==='take'?driving():riding(s.name,s.place))
    return next
  })
  return {seats,world,step}
}
test('when the driver goes, the first passenger drives on and the rest stay seated',()=>{
  for(const how of ['lost','out'] as const){
    const {seats,world,step}=crew(['Гість 5','Гість 3','Гість 9'],'Гість 1')
    assert.deepEqual(step(0),['stay','stay','stay'])
    if(how==='lost')world.delete('Гість 1')
    else world.set('Гість 1',foot)
    assert.deepEqual(step(100),['take','stay','stay'])
    assert.deepEqual(step(200),['asleep','stay','stay'])
    assert.deepEqual(aboard(world,'Гість 5'),[{name:'Гість 3',place:2},{name:'Гість 9',place:3}])
    assert.ok(seats[1].until===undefined)
  }
})
test('a passenger whose tab sleeps is skipped, so nobody hangs in the air',()=>{
  const {world,step}=crew(['Гість 5','Гість 3'],'Гість 1')
  step(0)
  world.delete('Гість 1')
  assert.deepEqual(step(100,['Гість 5']),['asleep','stay'])
  assert.deepEqual(step(2000,['Гість 5']),['asleep','stay'])
  assert.deepEqual(step(3200,['Гість 5']),['asleep','take'])
})
test('two people on one seat: the earlier guest keeps it, the other moves over',()=>{
  const {seats,step}=crew(['Гість 5','Гість 3'],'Гість 1')
  seats[1].place=1
  step(0);step(100)
  assert.deepEqual(seats.map(s=>s.place),[2,1])
  const full=crew(['Гість 2','Гість 3','Гість 4','Гість 5'],'Гість 1')
  const late:Seat={name:'Гість 1',kind:'car',place:4,self:'Гість 9'}
  assert.equal(follow(late,full.world,before,0),'move')
})

const pilot=(over:Partial<PeerCraft>={}):PeerCraft=>
  ({kind:'heli',index:0,x:0,y:0,z:0,yaw:0,pitch:0,roll:0,power:1,speed:0,turn:0,landed:true,places:[],...over})
function atPad(){
  const craft=createCraft(w),pad=craft.markers().find(m=>m.kind==='heli')!
  const p=new Player(w)
  p.craft=craft
  p.x=pad.x+3.2;p.z=pad.z;p.y=w.ground(p.x,p.z)
  const host=pilot({index:pad.index,x:pad.x,z:pad.z,y:w.height(pad.x,pad.z)})
  return {craft,pad,p,host}
}
test('a helicopter somebody flies is not waiting on its pad, and stays where they left it',()=>{
  const {craft,pad,p,host}=atPad()
  assert.deepEqual(craft.nearby(p),{kind:'heli',index:pad.index})
  craft.peers=[{...host,y:host.y+60,landed:false}]
  assert.equal(craft.nearby(p),undefined)
  assert.ok(!craft.solid(pad.x,pad.z,.3))
  const other=craft.markers().filter(m=>m.kind==='heli')[1]
  craft.park({kind:'heli',index:pad.index,x:other.x,z:other.z,y:w.height(other.x,other.z),yaw:0})
  assert.equal(craft.markers().find(m=>m.kind==='heli'&&m.index===pad.index)!.x,pad.x,'still in the air')
  craft.peers=[]
  craft.park({kind:'heli',index:pad.index,x:pad.x+1,z:pad.z,y:w.height(pad.x+1,pad.z),yaw:0})
  assert.equal(craft.markers().find(m=>m.kind==='heli'&&m.index===pad.index)!.x,pad.x+1)
})
test('a passenger flies along, cannot step out in the air and can take over there',()=>{
  const {craft,p,host}=atPad()
  assert.ok(craft.join({kind:'heli',index:host.index},host,p))
  assert.equal(craft.hull,undefined,'a passenger announces no helicopter of their own')
  const {x,z}=host
  const y=w.height(x,z)+90
  craft.carry(p,1/60,{...host,y,landed:false,speed:20},0)
  assert.deepEqual([p.x,p.y,p.z],[x,y,z])
  assert.equal(craft.flying,true)
  assert.equal(craft.leave(p),'air')
  craft.take()
  assert.equal(craft.hull!.landed,false)
  for(let i=0;i<600;i++)craft.tick(p,1/60,{f:0,s:0,up:0},false)
  assert.ok(Math.abs(p.y-y)<3,'the new pilot holds the height: '+(p.y-y))
})
test('after the landing a passenger steps out beside the helicopter',()=>{
  const {craft,p,host}=atPad()
  craft.join({kind:'heli',index:host.index},host,p)
  craft.carry(p,1/60,{...host,y:host.y+40,landed:false},0)
  craft.carry(p,1/60,host,0)
  assert.equal(craft.leave(p),undefined)
  assert.equal(craft.active,undefined)
  const d=Math.hypot(p.x-host.x,p.z-host.z)
  assert.ok(d>2&&d<7&&p.free(p.x,p.z,false))
})
test('a car passenger follows the driver and a jump on the map leaves the seat',()=>{
  const p=new Player(w)
  const place=w.city.places[0]
  p.place(place)
  let ended=0
  p.board(1)
  p.ride={step:dt=>p.carry(dt,{x:p.x+10*dt,y:p.y,z:p.z,yaw:Math.PI/2},10),end(){ended++;p.drive=false;p.ride=undefined}}
  const {x}=p
  for(let i=0;i<60;i++)p.tick(1/60,-1,1,false,true,false)
  assert.ok(Math.abs(p.x-x-10)<.01,'the pedals of a passenger do nothing')
  assert.equal(p.speed,10)
  assert.equal(p.gear,2)
  assert.equal(p.toggle(),false);assert.equal(p.recover(),false)
  p.place(place)
  assert.equal(ended,1);assert.equal(p.drive,false)
})
