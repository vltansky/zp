import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Player} from '../src/motion.ts'
import {halfLength,Trams,tramStopState,type Tram} from '../src/trams.ts'
import {followTram,leaveTram,nearbyTram,nearestTramStop,takeTram} from '../src/tramDrive.ts'
import {callsAt,onward,tramLines,type Track} from '../src/tramTrack.ts'
import {surveyWorld} from './surveyWorld.ts'

// The player drives a tram of the street (#250). Rails, lines and stops are
// the mapped ones, so the bot below drives real pieces of real routes.
const {world}=surveyWorld
const dt=.05
function depart(blocked:(x:number,z:number,r:number)=>boolean=()=>false,spot=nearestTramStop({x:1300,z:-300})!.p){
  const trams=new Trams(world,blocked),p=new Player(world)
  p.x=spot[0];p.z=spot[1];p.y=world.ground(p.x,p.z)
  trams.reset(p)
  const t=trams.trams.filter(t=>t.line).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]
  const step=(gas:number,brake=false)=>{
    p.tick(dt,gas,0,false,brake,false)
    trams.frame(p,dt)
    if(p.trip)followTram(p,trams.trams)
  }
  return {trams,p,t,step}
}
const beside=(p:Player,t:Tram,side=1.8)=>{p.x=t.x-t.v*side;p.z=t.z+t.u*side;p.y=world.ground(p.x,p.z,t.yFront)}

test('a standing tram can be boarded from either side, a passing one cannot',()=>{
  const {p,t}=depart()
  t.speed=0
  for(const side of [1.8,-1.8]){beside(p,t,side);assert.equal(nearbyTram(p,[t]),t)}
  t.speed=5;assert.equal(nearbyTram(p,[t]),undefined)
  t.speed=0;p.y+=6;assert.equal(nearbyTram(p,[t]),undefined,'boarded from another level')
  p.y-=6;p.x+=9;p.z+=9;assert.equal(nearbyTram(p,[t]),undefined)
})

test('the driver follows the line, makes the stops and stays on the rails',()=>{
  const {p,t,step}=depart()
  beside(p,t);takeTram(p,t)
  const names:string[]=[],missed:string[]=[]
  let top=0,far=0,x=t.x,z=t.z
  for(let i=0;i<20*420;i++){
    const c=t.driver!
    const gap=c.next?.gap
    if(c.end)break
    // Brake for the mark like a careful driver, then wait for the passengers.
    const stopping=t.speed**2/(2*1.4)
    if(gap!==undefined&&Math.abs(gap)<3&&t.speed<.05&&!c.open)c.open=true
    else if(c.event){(c.event.kind==='served'?names:missed).push(c.event.name);c.event=undefined;c.open=false}
    step(c.open?0:gap!==undefined&&gap<stopping+1?(gap<.8||t.speed>1.2?-1:.3):1)
    top=Math.max(top,t.speed);far+=Math.hypot(t.x-x,t.z-z)
    assert.ok(Math.hypot(t.x-x,t.z-z)<1.2,'the tram jumped')
    assert.ok(Math.abs(t.track.v*(t.front.x-t.track.a[0])-t.track.u*(t.front.z-t.track.a[1]))<.01,'off the rails')
    x=t.x;z=t.z
    if(t.door>0)assert.equal(t.speed,0,'moved with open doors')
    assert.deepEqual([p.x,p.z],[t.x,t.z])
  }
  assert.ok(names.length>=4,`${names.length} stops in ${far.toFixed(0)} m, missed ${missed}`)
  assert.equal(missed.length,0,missed.join())
  assert.ok(top>8&&top<=15.31,String(top))
})

// #261. Reproduce the reported centre 10 m past the northbound mark and
// mirror the run on the other track. The bogies cross a track joint here.
function approach(road:number,name='БК "Заводський"',ref='16'){
  const trams=new Trams(world),p=new Player(world)
  const line=tramLines.find(l=>l.ref===ref)!
  const serves=(s:Track['service'][number])=>s.name===name&&callsAt(s,line)
  let track=trams.tracks.find(t=>t.road.id===road&&t.service.some(serves))
  assert.ok(track,`line ${ref} at ${name}, way ${road}`)
  let at=track.stops[track.service.findIndex(serves)]-25
  while(at<0){track=track.prev[0];at+=track.len}
  const seed=tramLines.filter(l=>l.roads.has(track.road.id)).indexOf(line)
  assert.ok(seed>=0)
  const t=trams['spawn'](track,at,seed)!
  assert.equal(t.line?.ref,ref)
  trams.trams=[t]
  takeTram(p,t)
  const c=t.driver!
  const step=(gas=0)=>{
    c.gas=gas
    trams.frame(p,dt)
    followTram(p)
  }
  step()
  assert.equal(c.next?.name,name)
  const origin=c.next!.gap
  const driveTo=(gap:number)=>{
    for(let i=0;i<400&&(origin-t.metres>gap||t.speed>0);i++)step(origin-t.metres-gap>t.speed**2/(2*1.7)?1:-1)
    assert.equal(t.speed,0)
    assert.ok(Math.abs(origin-t.metres-gap)<.8,String(origin-t.metres))
  }
  return {c,t,step,driveTo}
}

test('the boarding window starts at the front doorway and ends at the rear doorway',()=>{
  // Relative to the nose the first and last doors are 2.1 and 12.5 m back.
  assert.equal(tramStopState(6),'ahead')
  assert.equal(tramStopState(5.9),'at')
  assert.equal(tramStopState(-20.5),'at')
  assert.equal(tramStopState(-20.6),'past')
})

test('both directions of line 16 still board while the back of the tram is at the stop',()=>{
  for(const road of [82379376,82379502]){
    const {c,t,step,driveTo}=approach(road)
    driveTo(-17.4)
    if(road===82379376)assert.ok(Math.hypot(t.x-4119,t.z+4243)<1)
    assert.equal(c.event,undefined)
    c.open=true
    for(let i=0;i<80;i++)step()
    assert.equal(c.served,1)
    assert.deepEqual(c.event,{kind:'served',name:'БК "Заводський"'})
  }
})

test('Vodolikarnia can be found at the reported position and served on both tracks',()=>{
  const stop=nearestTramStop({x:4911,z:-3312})!
  assert.equal(stop.name,'Водолікарня')
  assert.ok(stop.away<10)
  for(const road of [839629305,199832656]){
    const {c,step,driveTo}=approach(road,stop.name)
    driveTo(0)
    c.open=true
    for(let i=0;i<80;i++)step()
    assert.deepEqual(c.event,{kind:'served',name:stop.name})
  }
})

test('the nearest-stop chooser finds line 8 beyond the junction',()=>{
  const stop=nearestTramStop({x:5637,z:-4670})!
  assert.equal(stop.name,'Північне селище')
  assert.ok(stop.away<1)
  const {t}=depart(undefined,stop.p)
  assert.equal(t.line?.ref,'8')
})

test('line 8 serves the restored branch in both directions and at the terminal',()=>{
  for(const [road,name] of [[839629296,'Північне селище'],[199832657,'Північне селище'],[1193126008,'Кремнійполімер']] as const){
    const {c,step,driveTo}=approach(road,name,'8')
    driveTo(0)
    c.open=true
    for(let i=0;i<80;i++)step()
    assert.deepEqual(c.event,{kind:'served',name})
  }
})

test('line 3 boards on both tracks at the seven reported stops, clear of the crossings',()=>{
  // Rounded reference northings (Wikiroutes) and crossing centres (OSM).
  const stops:[name:string,north:number,south:number,northZ:number,southZ:number,crossingZ?:number][]=[
    ['ЗАЗ',813891110,163288118,5700,5770],
    ['Автовокзал',813891110,163288118,5295,5293],
    ['майдан Волі',813891122,334670110,3911,3839,3859],
    ['вул. 1-а Ливарна',813891113,334670110,3546,3525,3531],
    ['вул. Фортечна',813891113,334670110,3211,3167,3184],
    ['Малий ринок',813891113,334670110,2734,2705,2717],
    ['Майдан Вернадського',813891113,334670110,2270,2296],
  ]
  for(const [name,north,south,northZ,southZ,crossingZ] of stops){
    for(const [road,z] of [[north,northZ],[south,southZ]]){
      const {c,t,step,driveTo}=approach(road,name,'3')
      driveTo(0)
      const noseZ=t.z+t.v*halfLength
      assert.ok(Math.abs(noseZ-z)<16,`${name} on ${road} near ${z}`)
      if(crossingZ!==undefined)assert.ok((crossingZ-noseZ)*t.v>0,`${name} on ${road} crossed the junction`)
      c.open=true
      for(let i=0;i<80;i++)step()
      assert.deepEqual(c.event,{kind:'served',name})
    }
  }
})

test('closing the doors before boarding finishes restarts the wait',()=>{
  const {c,step,driveTo}=approach(82379376)
  driveTo(0)
  c.open=true
  for(let i=0;i<50;i++)step()
  assert.ok(c.held>1)
  c.open=false
  step()
  assert.equal(c.held,0)
  c.open=true
  for(let i=0;i<35;i++)step()
  assert.equal(c.served,0)
  for(let i=0;i<20;i++)step()
  assert.equal(c.served,1)
})

test('a stop driven past is told once and the next one takes its place',()=>{
  const {p,t,step}=depart()
  beside(p,t);takeTram(p,t)
  step(1)
  const first=t.driver!.next!
  assert.ok(first?.gap>0)
  for(let i=0;i<20*200&&!t.driver!.event;i++)step(1)
  assert.equal(t.driver!.event?.kind,'missed')
  step(1)
  assert.ok(t.driver!.next===null||t.driver!.next!.at!==first.at||t.driver!.next!.track!==first.track)
  assert.equal(t.driver!.served,0)
})

test('the tram halts by itself before somebody on the track, whatever the driver holds',()=>{
  let wall:{x:number;z:number}|undefined
  const {p,t,step}=depart((x,z,r)=>!!wall&&Math.hypot(x-wall.x,z-wall.z)<r+.4)
  beside(p,t);takeTram(p,t)
  for(let i=0;i<20*12;i++)step(1)
  assert.ok(t.speed>4,String(t.speed))
  const ahead=t.speed**2/(2*2.4)+18
  // On the rails ahead, round the bends too.
  let track=t.track,at=t.at+ahead
  while(at>track.len){at-=track.len;track=onward(track,t.line)}
  wall={x:track.a[0]+track.u*at,z:track.a[1]+track.v*at}
  for(let i=0;i<20*15;i++){
    step(1)
    if(wall&&Math.abs((wall.x-t.x)*t.v-(wall.z-t.z)*t.u)<1)assert.ok((wall.x-t.x)*t.u+(wall.z-t.z)*t.v>7.3,'hit')
  }
  assert.ok(t.speed<.1,String(t.speed))
  assert.ok(t.driver!.cut)
  // Space is the quicker way to a halt than S.
  wall=undefined
  const halt=(gas:number,brake:boolean)=>{for(let i=0;i<20*10;i++)step(1);let s=0;while(t.speed>.05){step(gas,brake);s+=dt}return s}
  assert.ok(halt(0,true)<halt(-1,false))
})

test('getting out needs a halt, and the next driver takes the tram away',()=>{
  const {p,t,trams,step}=depart()
  beside(p,t);takeTram(p,t)
  for(let i=0;i<60;i++)step(1)
  assert.equal(leaveTram(p),'speed')
  while(t.speed>.05)step(-1)
  assert.equal(leaveTram(p),undefined)
  assert.ok(!p.trip&&!t.driver&&!p.drive&&p.free(p.x,p.z))
  p.x+=120
  const at=t.metres
  for(let i=0;i<20*40;i++)trams.frame(p,dt)
  assert.ok(t.metres>at+20,'it stayed there')
  // A jump on the map leaves the controls at once.
  const other=depart()
  beside(other.p,other.t);takeTram(other.p,other.t)
  other.p.place({p:[0,0],target:[0,1]} as never)
  assert.ok(!other.p.trip&&!other.t.driver)
})

test('a tram ordered to a stop comes from afar and waits there',()=>{
  const stop=nearestTramStop({x:1300,z:-300})!
  const {trams,p}=depart(undefined,stop.p)
  trams.trams=[];trams.order(...stop.p)
  const near=()=>trams.trams.find(t=>t.speed<.01&&Math.hypot(t.x-stop.p[0],t.z-stop.p[1])<60)
  let waited=0
  p.x+=6
  for(let i=0;i<20*90;i++){
    const known=new Set(trams.trams)
    trams.frame(p,dt)
    for(const t of trams.trams)if(!known.has(t))assert.ok(Math.hypot(t.x-p.x,t.z-p.z)>100,'appeared beside the player')
    if(near())waited+=dt
  }
  assert.ok(waited>30,`waited ${waited.toFixed(0)} s`)
})
