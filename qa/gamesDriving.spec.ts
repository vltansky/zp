import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance,isDrive} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {rounds,Trip} from '../src/games/delivery.ts'
import {Drive,shifts} from '../src/games/shift.ts'
import {FreeShift,circle,kerbside} from '../src/games/freeShift.ts'
import {calls} from '../src/games/taxi.ts'
import {rides} from '../src/games/turbo.ts'
import {busLine} from '../src/busNetwork.ts'
import {Traffic} from '../src/traffic.ts'
import {length,route} from '../src/games/route.ts'
import {Parking,fit,hitsCone,yards} from '../src/games/valet.ts'
import {berth} from '../src/games/craneScene.ts'
import {barge,quay} from '../src/games/crane.ts'
import {booth,boothPoint} from '../src/games/kioskScene.ts'
import {parkPilot,planPark,roadPilot,yardFree} from './gamePilots.ts'
import {packedWorld} from './packedWorld.ts'

const city=packedWorld.city
const world=packedWorld.world

test('every delivery point is a free kerb on a mapped road and the legs are joined legally',()=>{
  const p=new Player(world)
  for(const [i,r] of rounds.entries()){
    let from=r.start,total=0
    for(const s of r.stops){
      const {edge,d}=world.street(...s.p,false,true)
      assert.ok(edge&&d<edge.r.w/2,s.name+' is '+d+' m off the road')
      const yaw=Math.atan2(edge.b[0]-edge.a[0],edge.a[1]-edge.b[1])
      assert.ok(p.free(...s.p,true,yaw),s.name+' is blocked')
      const path=route(world,from,s.p)
      assert.ok(path,'no way to '+s.name)
      for(let k=2;k<path.length-1;k++){
        const legal=world.near(...path[k]).edges.some(e=>isDrive(e.r)&&(on(path[k-1],e.a,e.b)&&on(path[k],e.a,e.b))&&
          (!e.r.oneway||distance(path[k-1],e.a)<=distance(path[k],e.a)))
        assert.ok(legal,s.name+': step '+k+' is not a road')
      }
      // The mark must lie on the side the driver arrives on, not across a
      // median fence where only its glow is within reach.
      const kerb=path.at(-1)===s.p?path.at(-2)!:path.at(-1)!
      assert.ok(distance(kerb,s.p)<3.2,s.name+' lies '+distance(kerb,s.p)+' m from the end of its route')
      const m=length(path)
      assert.ok(m<distance(from,s.p)*2.2+400,s.name+' detours '+m)
      total+=m;from=s.p
    }
    // 13 m/s is 47 km/h. The limit forgives a slow driver, gold wants a
    // steady one, and neither asks for more than the car can do in town.
    const pace=total/r.gold,slow=total/r.limit
    console.log('round',i,Math.round(total),'m, gold',pace.toFixed(1),'m/s, limit',slow.toFixed(1),'m/s')
    assert.ok(pace<17&&pace>8&&slow<11,'round '+i+' pace '+pace+' / '+slow)
  }
})
const on=(q:[number,number],a:[number,number],b:[number,number])=>distance(q,a)+distance(q,b)-distance(a,b)<.01

test('the real car delivers every round over the mapped streets, wet or dry',()=>{
  for(const [i,r] of rounds.entries()){
    const p=new Player(world),trip=new Trip(r),dt=1/60,log:string[]=[]
    const first=route(world,r.start,r.stops[0].p)!,a=first[0],b=first.find(q=>distance(q,a)>3)!
    // The same entry as the game: stand at the kerb, take the nearest lane.
    p.place({id:'game',name:'',current:'',note:'',p:r.start,target:b})
    assert.ok(p.toggle('opening'),'round '+i+' has no lane to start in')
    let leg=0,drive=roadPilot(world,route(world,[p.x,p.z],trip.stop.p)!,r.calm?4:5.5)
    let vx=0,vz=0,event:string|undefined
    while(!event||event==='delivered'){
      const {f,s}=drive(p,dt)
      assert.notEqual(p.tick(dt,f,s,false,false,r.weather==='Rain'),'rescued','round '+i+' left the bank')
      const ux=p.speed*Math.sin(p.yaw)+p.side*Math.cos(p.yaw),uz=p.side*Math.sin(p.yaw)-p.speed*Math.cos(p.yaw)
      const hit=trip.cargo.ride(vx,vz,ux,uz,dt)
      if(hit)log.push('hit '+hit.toFixed(1)+' at '+p.x.toFixed(0)+','+p.z.toFixed(0))
      vx=ux;vz=uz
      event=trip.frame(dt,p.x,p.z,p.speed)
      if(trip.stop&&trip.leg!==leg){leg=trip.leg;log.push('leg '+trip.elapsed.toFixed(0)+' s');drive=roadPilot(world,route(world,[p.x,p.z],trip.stop.p)!,r.calm?4:5.5)}
    }
    console.log('drive',i,event,trip.elapsed.toFixed(0)+' s of '+r.gold+'/'+r.limit,'cargo',trip.cargo.condition.toFixed(2),log.join('; '),'end',p.x.toFixed(0),p.z.toFixed(0))
    assert.equal(event,'done','round '+i)
    assert.deepEqual(trip.result().met,[true,true,true],'round '+i)
  }
})
test('route 93 stops at its own mapped platforms, and a steady driver wins the shift',()=>{
  const platforms=[...new Traffic(world).buses.stops.values()].flat()
  for(const r of shifts){
    for(const h of r.halts){
      const near=platforms.filter(b=>b.lane.u*h.way[0]+b.lane.v*h.way[1]>.9&&distance([b.lane.a[0]+b.lane.u*b.at,b.lane.a[1]+b.lane.v*b.at],h.at)<5)
      assert.ok(near.some(b=>b.lines.includes(busLine(-93))),h.name+' is no stop of the route')
    }
    const p=new Player(world),shift=new Drive(r),dt=1/60,ahead:[number,number]=[r.start[0]+r.way[0]*10,r.start[1]+r.way[1]*10]
    p.place({id:'game',name:'',current:'',note:'',p:r.start,target:ahead})
    assert.ok(p.toggle('opening'),'no lane to start in')
    let leg=-1,drive:ReturnType<typeof roadPilot>|undefined,vx=0,vz=0,event:string|undefined
    while(!event||event==='served'){
      if(leg!==shift.leg){leg=shift.leg;const way=route(world,[p.x,p.z],shift.halt!.at);assert.ok(way);drive=roadPilot(world,way,3.5,14)}
      const {f,s}=drive!(p,dt)
      p.tick(dt,f,s,false,false,false)
      const ux=p.speed*Math.sin(p.yaw)+p.side*Math.cos(p.yaw),uz=p.side*Math.sin(p.yaw)-p.speed*Math.cos(p.yaw)
      shift.cargo.ride(vx,vz,ux,uz,dt);vx=ux;vz=uz
      event=shift.frame(dt,p.x,p.z,p.speed)
    }
    console.log('shift',event,shift.elapsed.toFixed(0)+' s of '+r.gold+'/'+r.limit,'calm',shift.cargo.condition.toFixed(2),'hits',shift.cargo.crashes)
    assert.equal(event,'done');assert.deepEqual(shift.result().met,[true,true,true])
  }
})
// The same numbers every run.
const dice=(seed:number)=>()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646}
test('the free shift calls at mapped platforms of route 93 both ways and turns round on mapped roads',()=>{
  const platforms=[...new Traffic(world).buses.stops.values()].flat()
  for(const [i,h] of circle.entries()){
    const near=platforms.filter(b=>b.lane.u*h.way[0]+b.lane.v*h.way[1]>.9&&distance([b.lane.a[0]+b.lane.u*b.at,b.lane.a[1]+b.lane.v*b.at],h.at)<5)
    assert.ok(near.some(b=>b.lines.includes(busLine(-93))),h.name+' '+i+' is no stop of the route')
    const to=circle[(i+1)%circle.length],path=route(world,h.at,to.at)
    assert.ok(path&&length(path)<distance(h.at,to.at)+500,'the way on from '+h.name+' '+i)
  }
})
test('a steady driver works a full circle and a half, lets people out on request and keeps the saloon calm',()=>{
  const p=new Player(world),shift=new FreeShift(dice(5)),dt=1/60,seen=new Map<string,number>(),moods=new Set<string>()
  const [x0,z0]=circle[0].at,[u,v]=circle[0].way
  p.place({id:'game',name:'',current:'',note:'',p:[x0,z0],target:[x0+u*10,z0+v*10]})
  assert.ok(p.toggle('opening'),'no lane to start in')
  let drive:ReturnType<typeof roadPilot>,vx=0,vz=0,calm=1
  const head=()=>{const way=route(world,[p.x,p.z],shift.target)!;drive=roadPilot(world,way,3.3,15);return length(way)}
  shift.depart(head())
  for(let t=0;t<2400&&shift.trip<4;t+=dt){
    const {f,s}=drive!(p,dt)
    p.tick(dt,f,s,false,false,false)
    const ux=p.speed*Math.sin(p.yaw)+p.side*Math.cos(p.yaw),uz=p.side*Math.sin(p.yaw)-p.speed*Math.cos(p.yaw)
    if(shift.riders)shift.cargo.ride(vx,vz,ux,uz,dt)
    vx=ux;vz=uz
    const event=shift.frame(dt,p.x,p.z,p.speed)
    calm=Math.min(calm,shift.cargo.condition);moods.add(shift.mood.name)
    if(!event)continue
    seen.set(event,(seen.get(event)??0)+1)
    if(event==='served'||event==='trip')shift.depart(head())
    else if(event==='wish'){
      const path=route(world,[p.x,p.z],shift.halt.at)!
      shift.ask(kerbside(world,path,(a,b,yaw)=>p.free(a,b,true,yaw)))
      if(shift.spot){
        const away=distance([p.x,p.z],shift.spot.at)
        assert.ok(away>60&&away<290,'asked '+away+' m ahead')
        head()
      }
    }else if(event!=='walkout')head()
  }
  console.log('free shift',JSON.stringify([...seen]),shift.takings,'UAH, calm',calm.toFixed(2),'passengers',shift.carried)
  assert.equal(shift.trip,4,'stuck on trip '+shift.trip);assert.equal(moods.size,4)
  assert.ok(seen.get('let out')!>=3&&!seen.has('missed')&&!seen.has('walkout'))
  assert.ok(calm>.6&&shift.takings>150)
})
test('a request on the way never stops the van in a junction or on top of the next platform',()=>{
  let found=0
  // The van turns round empty, so nobody asks between the last platform and the first.
  for(const [i,h] of circle.entries())if(!h.last){
    const to=circle[i+1],path=route(world,h.at,to.at)!,p=new Player(world),spot=kerbside(world,path,(a,b,yaw)=>p.free(a,b,true,yaw))
    if(!spot)continue
    found++
    assert.ok(distance(spot.at,to.at)>60,h.name+' '+i)
    assert.ok(world.street(...spot.at,false,true).d<world.street(...spot.at,false,true).edge!.r.w/2,h.name+' '+i+' is off the road')
  }
  assert.ok(found>=8,'only '+found+' legs have a place to stop')
})
test('the real car parks in every yard without a touch, within the gold time',()=>{
  for(const [i,y] of yards.entries()){
    const p=new Player(world),{start,bay}=y
    Object.assign(p,{drive:true,x:start.x,z:start.z,yaw:start.yaw,y:world.ground(start.x,start.z)})
    assert.ok(p.free(p.x,p.z),'yard '+i+' start')
    assert.ok(p.free(bay.x,bay.z,true,bay.yaw),'yard '+i+' bay')
    assert.ok(!y.cones.some(c=>hitsCone(bay,c)||hitsCone(start,c)))
    const plan=planPark(yardFree(world,p),y)
    assert.ok(plan,'yard '+i+' has no way in')
    const park=new Parking(y),drive=parkPilot(plan)
    let event:string|undefined
    for(let t=0;t<y.limit&&event!=='done'&&event!=='late';t+=1/60){
      const {f,s}=drive(p)
      p.tick(1/60,f,s,false,false,false)
      event=park.frame(1/60,p,p.speed,[[.02,0],[-.02,0],[0,.02],[0,-.02]].some(([a,b])=>!p.free(p.x+a,p.z+b)))
    }
    assert.deepEqual(park.result().met,[true,true,true],'yard '+i+' '+JSON.stringify([event,park.result().rows,fit(bay,p)]))
  }
})
test('the bays lie between surveyed parked cars, so the squeeze is real',()=>{
  for(const {bay} of yards){
    const cars=world.near(bay.x,bay.z).parked.filter(c=>Math.hypot(c.x-bay.x,c.z-bay.z)<5)
    assert.ok(cars.length>=1)
  }
})
test('the port scene floats on the mapped Dnipro beside the wharf',()=>{
  const c=Math.cos(berth.angle),s=Math.sin(berth.angle)
  const at=(u:number,v:number):[number,number]=>[berth.x+u*c+v*s,berth.z-u*s+v*c]
  for(const u of [-barge.half,0,barge.half])for(const v of [-barge.beam,barge.beam])assert.ok(world.wet(...at(u,barge.v+v)),'barge corner '+u+','+v)
  const back=at(0,quay.back)
  assert.ok(!world.wet(...back)&&world.height(...back)<berth.level+.05,'the bank pokes through the slab')
  for(const u of [-quay.half,quay.half])assert.ok(!world.wall(...at(u,quay.back),.5))
  assert.ok(world.city.roads.some(r=>/Портова/.test(r.name??'')&&r.p.some(q=>distance(q,[berth.x,berth.z])<400)))
})
test('the counter stands at a kiosk of the register with room for a queue',()=>{
  const kiosk=[...world.cells.values()].flatMap(c=>c.details).find(d=>d.id==='ts/1346')
  assert.ok(kiosk)
  assert.ok(distance(kiosk.p[0],[booth.x,booth.z])<.01&&Math.abs(kiosk.angle!-booth.angle)<1e-4)
  for(const u of [-1,0,1])for(const v of [2.35,3.4,4.4,5.5])assert.ok(!world.wall(...boothPoint(u,v),.32),u+','+v)
})

test('route 93 and both taxi games name Poliak Square at the same mapped stop',()=>{
  const stop=shifts[0].halts[1]
  assert.equal(stop.name,'Площа ім. О.В. Поляка')
  assert.ok(distance(stop.at,[167.26,-381.61])<15)
  for(const ride of [calls[0],rides[0],rides[rides.length-1]]){
    assert.ok(distance(stop.at,ride.to)<75)
    assert.equal(ride.destination,stop.name)
  }
  assert.match(calls[0].request,/Поляка/)
})
