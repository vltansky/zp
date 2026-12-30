import assert from 'node:assert/strict'
import {test} from 'node:test'
import {opening,stance} from '../src/boarding.ts'
import {Traffic} from '../src/traffic.ts'
import {FootTraffic} from '../src/footTraffic.ts'
import {surveyWith} from './surveyWith.ts'

const world=surveyWith('details','signals','trees').world
const cases=[
  [4126457164,-486.11253,-832.19822],
  [622289924,1204.66,446.62],
  [1054380481,1604.53,780.20],
  [13432089245,-397,-937],
  [1738581416,167.88,-382.4]
] as const

for(const [id,x,z] of cases)test('passenger enters through a stationary open door and stays with the vehicle '+id,()=>{
  const player={x,z,yaw:0,drive:false}
  const traffic:Traffic=new Traffic(world,(x,z,r)=>foot.obstacle(x,z,r+.05))
  const foot:FootTraffic=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r),()=>traffic.cars,traffic.buses.served)
  traffic.reset(player)
  foot.reset(player)
  const bus=traffic.cars.find(c=>c.service?.atStop===id)!
  const eligible=foot.people.filter(w=>w.stop===id&&!w.seated)
  const stages=new Map<number,Set<string>>()
  let moving=0
  for(let i=0;i<420;i++){
    traffic.frame(player,.04)
    foot.frame(player,.04)
    const occupants=eligible.filter(w=>w.ride?.car===bus)
    assert.ok(occupants.length<=(bus.service!.coach?1:2))
    assert.ok(occupants.filter(w=>w.ride!.phase!=='aboard').length<=1)
    for(const w of occupants){
      const ride=w.ride!
      if(!stages.has(w.seed))stages.set(w.seed,new Set())
      stages.get(w.seed)!.add(ride.phase)
      const dx=w.x-bus.x,dz=w.z-bus.z
      const along=dx*bus.u+dz*bus.v,side=dz*bus.u-dx*bus.v
      if(ride.phase!=='aboard'){
        assert.equal(bus.speed,0)
        assert.ok(bus.service!.door>.98)
      }
      if(ride.phase==='climb')assert.ok(Math.abs(along-(bus.service!.coach?-2.9:.55))<.055)
      if(ride.phase==='aboard'){
        assert.ok(bus.service!.onboard?.includes(w.seed))
        assert.ok(Math.abs(side)<.18)
        assert.ok(w.y-world.ground(bus.x,bus.z)>.55)
      }
    }
    assert.equal(occupants.length,stages.size,'passenger lost while riding')
    if(occupants.length===2)assert.ok(Math.hypot(occupants[0].x-occupants[1].x,occupants[0].z-occupants[1].z)>.75)
    if(occupants.length&&bus.speed>.1)moving++
  }
  assert.ok(stages.size>=1)
  if(id===622289924)assert.equal(stages.size,2)
  for(const phases of stages.values())assert.deepEqual([...phases],['approach','climb','aboard'])
  assert.ok(moving>10)
  assert.ok(bus.metres>5)
})

test('a blocked approach cannot hold the doors indefinitely or teleport a passenger',()=>{
  const [id,x,z]=cases[1]
  const player={x,z,yaw:0,drive:false}
  let sign=0,barrier=Infinity
  const traffic=new Traffic(world)
  const foot=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r)||(x-barrier)*sign>0,()=>traffic.cars,traffic.buses.served)
  traffic.reset(player)
  foot.reset(player)
  const bus=traffic.cars.find(c=>c.service?.atStop===id)!
  for(let i=0;i<12;i++){traffic.frame(player,.04);foot.frame(player,.04)}
  const w=foot.people.find(w=>w.ride?.car===bus)!
  const {startX,startZ,endX,endZ}=w.ride!
  sign=Math.sign(endX-startX)
  barrier=(endX+startX)*.5
  let lastX=w.x,lastZ=w.z
  for(let i=0;i<180;i++){
    traffic.frame(player,.04);foot.frame(player,.04)
    assert.ok(Math.hypot(w.x-lastX,w.z-lastZ)<.075)
    assert.ok((w.x-barrier)*sign<=0)
    lastX=w.x;lastZ=w.z
  }
  assert.ok(Math.hypot(w.x-startX,w.z-startZ)<.025)
  assert.equal(w.ride,undefined)
  assert.ok(bus.metres>1)
  assert.notEqual(startZ,endZ)
})

test('a longer clear walk along the platform can reach a door near the end of the vehicle',()=>{
  const traffic=new Traffic(world)
  const flow=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r),()=>traffic.cars,traffic.buses.served)
  for(const id of [1748616261,1748616249,7444544802]){
    const s=[...world.cells.values()].flatMap(c=>c.details).find(s=>s.id==='stop/'+id)!
    const [a,b]=s.p[0]
    const observer={x:a+Math.cos(s.angle!)*17,z:b+Math.sin(s.angle!)*17,yaw:s.angle!,drive:false}
    traffic.reset(observer);flow.reset(observer)
    const car=traffic.cars.find(c=>c.service?.atStop===id)!
    flow.frame(observer,.04)
    assert.ok(flow.people.some(w=>w.ride?.car===car),String(id))
  }
})

test('a coach or trolley holds its doors for the far end of the platform, then leaves with its rider',()=>{
  const traffic:Traffic=new Traffic(world,(x,z,r)=>foot.obstacle(x,z,r+.05))
  const foot=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r),()=>traffic.cars,traffic.buses.served)
  for(const id of [1012848663,1738581397,5028826021,1750215373]){
    const stop=[...world.cells.values()].flatMap(c=>c.details).find(s=>s.id==='stop/'+id)!
    const [x,z]=stop.p[0],yaw=stop.angle!
    const player={x:x+17*Math.cos(yaw),z:z+17*Math.sin(yaw),yaw,drive:false}
    traffic.reset(player)
    foot.reset(player)
    const bus=traffic.cars.find(c=>c.service?.atStop===id&&c.service.coach)!
    const s=bus.service!
    const w=foot.people.find(w=>w.stop===id&&!w.seated)!
    // A car cutting across the walk still prevents a boarding invitation.
    const doorX=bus.x+bus.u*opening(true)-bus.v*stance(true)
    const doorZ=bus.z+bus.v*opening(true)+bus.u*stance(true)
    foot.frame({x:(w.x+doorX)/2,z:(w.z+doorZ)/2,yaw,drive:true},.04)
    assert.equal(w.ride,undefined)
    assert.equal(s.entering,undefined)
    const distance=Math.hypot(doorX-w.x,doorZ-w.z)
    assert.ok(distance>5&&distance<6.35)
    const phases=new Set<string>()
    for(let i=0;i<300;i++){
      traffic.frame(player,.04)
      foot.frame(player,.04)
      const ride=w.ride
      assert.ok(ride&&ride.car===bus,String(id))
      phases.add(ride.phase)
      assert.ok(!traffic.obstacle(w.x,w.z,.3,bus))
      if(ride.phase==='aboard'){
        assert.deepEqual(s.onboard,[w.seed])
        assert.equal(s.entering,undefined)
        if(bus.speed>.1)break
      }else{
        assert.equal(bus.speed,0)
        assert.equal(s.entering,w.seed)
        assert.equal(s.door,1)
      }
    }
    assert.deepEqual([...phases],['approach','climb','aboard'])
    assert.ok(bus.speed>.1&&s.door===0)
  }
})

test('an open door can restore its waiting rider near a pedestrian without spawning on the player',()=>{
  const observer={x:167.88,z:-382.4,yaw:.99,drive:false}
  const traffic=new Traffic(world)
  const flow=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r),()=>traffic.cars,traffic.buses.served)
  const id=1738581416
  traffic.reset(observer)
  const van=traffic.cars.find(c=>c.service?.atStop===id)
  assert.equal(van?.service?.line.ref,'17')
  const queue=(p=observer)=>{
    flow.reset(p)
    return flow.people.filter(w=>w.stop===id)
  }
  const [rider]=queue()
  assert.ok(rider)
  assert.ok(Math.hypot(rider.x-observer.x,rider.z-observer.z)>=3)
  assert.deepEqual(queue({...observer,x:rider.x,z:rider.z}),[])
  assert.deepEqual(queue({...observer,drive:true}),[])
  assert.equal(queue()[0].seed,rider.seed)
  van!.service!.door=0
  assert.deepEqual(queue(),[])
})

test('a queue waits for a minibus arriving from upstream at a stop without an initial vehicle',()=>{
  const id=8254788187
  const stop=[...world.cells.values()].flatMap(c=>c.details).find(s=>s.id==='stop/'+id)!
  const [x,z]=stop.p[0],yaw=stop.angle!
  const player={x:x+17*Math.cos(yaw),z:z+17*Math.sin(yaw),yaw,drive:false}
  const traffic=new Traffic(world)
  // A rideable trolleybus can take this queue before the minibus arrives.
  // Isolate the minibus schedule while retaining traffic and door physics.
  traffic.trolleys.starts.length=0
  const foot=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r),()=>traffic.cars,traffic.buses.served)
  traffic.reset(player)
  foot.reset(player)
  assert.ok(!traffic.buses.starts.some(b=>b.id===id))
  const queue=foot.people.filter(w=>w.stop===id&&!w.seated)
  assert.ok(queue.length)
  for(let i=0;i<2000;i++){
    traffic.frame(player,.04)
    foot.frame(player,.04)
    if(i===500)assert.ok(queue.every(w=>w.stop===id&&w.metres===0))
    for(const w of queue){
      if(!w.ride)continue
      const {car,phase}=w.ride
      assert.equal(car.service!.coach,false)
      if(phase!=='aboard'){
        assert.equal(car.service!.atStop,id)
        assert.equal(car.speed,0)
        assert.equal(car.service!.door,1)
      }else if(car.speed>1){
        assert.equal(car.service!.door,0)
        return
      }
    }
  }
  assert.fail('no minibus departed with a waiting passenger')
})

test('a passerby can join an empty queue without jumping or leaving the footpath',()=>{
  const [id,x,z]=cases[1]
  const player={x,z,yaw:0,drive:false}
  const traffic=new Traffic(world)
  const foot=new FootTraffic(world,()=>false,()=>[],traffic.buses.served)
  foot.reset(player)
  const w=foot.people.find(w=>!w.waiting&&!w.edge.crossing)!
  const stop=[...world.cells.values()].flatMap(c=>c.details).find(s=>s.id==='stop/'+id)!
  const [a,b]=stop.p[0],u=Math.cos(stop.angle!),v=Math.sin(stop.angle!)
  const px=a-v*.65,pz=b+u*.65
  const edge={...w.edge,a:[px-4*u,pz-4*v] as [number,number],b:[px+4*u,pz+4*v] as [number,number],len:8}
  Object.assign(w,{x:px,z:pz,y:world.ground(px,pz),scale:.96,edge,at:4,sign:1,speed:1.2})
  foot.people=[w]
  foot.seconds=.48
  foot.frame(player,.04)
  assert.equal(w.stop,id)
  assert.equal(w.speed,0)
  assert.deepEqual([w.x,w.z],[px,pz])
  assert.equal(w.edge,edge)
})

for(const blocked of [false,true])test('route 93 drops riders onto a new footpath or takes them onward if blocked='+blocked,()=>{
  const [id,x,z]=cases[1]
  const p={x,z,yaw:0,drive:false}
  const traffic=new Traffic(world)
  // A rideable trolleybus can take this queue before the minibus arrives.
  // Isolate the minibus schedule while retaining traffic and door physics.
  traffic.trolleys.starts.length=0
  const foot=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r),()=>traffic.cars,traffic.buses.served)
  traffic.reset(p)
  foot.reset(p)
  const car=traffic.cars.find(c=>c.service?.atStop===id)!
  const service=car.service!
  assert.equal(service.line.ref,'93')
  const queue=foot.people.filter(w=>w.stop===id&&!w.seated)
  const riders=new Map<number,number>()
  const left:number[]=[]
  let obstacle=false
  for(let i=0;i<2500;i++){
    // Follow a single vehicle without unrelated jams. Keep the actual lane
    // changes, door controller and pedestrian streaming on this 420 m trip.
    traffic.cars=[car]
    traffic.frame(p,.04)
    if(i>300&&(!obstacle||service.last===1012848663)){p.x=car.x-car.u*15;p.z=car.z-car.v*15}
    const positions=queue.map(w=>[w.x,w.y,w.z])
    foot.frame(p,.04)
    for(const [j,w] of queue.entries()){
      const ride=w.ride
      if(ride?.phase==='aboard'&&ride.car===car)riders.set(w.seed,w.metres)
      if(ride?.exit){
        assert.equal(service.atStop,1012848663)
        assert.equal(service.door,1)
        assert.equal(car.speed,0)
        assert.equal(service.entering,w.seed)
        if(blocked&&ride.t<.75){p.x=ride.endX;p.z=ride.endZ;obstacle=true}
      }
      if(!ride&&riders.has(w.seed)&&!left.includes(w.seed)){
        const [x,y,z]=positions[j]
        assert.ok(Math.hypot(x-w.x,y-w.y,z-w.z)<.16)
        assert.ok(w.edge.fromDoor&&w.waited)
        assert.ok(!service.onboard?.includes(w.seed))
        left.push(w.seed)
      }
    }
    if(service.last===1012848663&&car.speed>1&&(blocked||left.length===2&&
      queue.filter(w=>left.includes(w.seed)).every(w=>!w.edge.access&&w.metres>riders.get(w.seed)!+10)))break
  }
  assert.equal(riders.size,2)
  assert.equal(service.last,1012848663)
  assert.ok(car.speed>1)
  assert.equal(service.entering,undefined)
  assert.equal(obstacle,blocked)
  assert.deepEqual(service.onboard,blocked?[...riders.keys()]:[])
  assert.deepEqual(left,blocked?[]:[...riders.keys()].reverse())
  for(const w of queue.filter(w=>riders.has(w.seed))){
    assert.ok(foot.people.includes(w))
    if(blocked)assert.equal(w.ride?.phase,'aboard')
    else assert.ok(!w.ride&&!w.edge.access&&!w.waiting&&w.metres>riders.get(w.seed)!+10)
  }
})
