import {surveyWorld} from './surveyWorld.ts'
import {avenueStreet} from '../src/avenueStreet.ts'
import type {Batch,Blocker} from '../src/street.ts'
import {cushion,coasterTop} from '../src/cafeTable.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {avenueLayout} from '../src/avenueLayout.ts'
import {dumkaRailDepth,dumkaTerraces,dumkaVenue} from '../src/dumkaTerraces.ts'
import {cafeSeats,drinkFor,nearestSeat,wireSeats,seatAtPose} from '../src/cafeSeats.ts'
import {cafeDrink,cheerTime,drained,lift,sipTime} from '../src/cafeDrink.ts'
import {decode} from '../src/cityWire.ts'
import {Player} from '../src/motion.ts'

const {city,world}=surveyWorld
const tables=[...avenueLayout(world).values()].flat().filter(f=>f.kind==='table')
const seats=cafeSeats(world)
const tentSeats=seats.filter(s=>s.venue==='Sir Lancelot')
const added=seats.filter(s=>s.venue==='Sir Lancelot'||s.venue==='TRIBUNA'||s.venue==='Jobs Cafe')
const tribuna=seats.filter(s=>s.venue==='TRIBUNA')
const blocks:Blocker[]=[]
const batch={block(){},stamp(){},shadow(){}} as unknown as Batch
for(const [id,page] of avenueLayout(world)){
  const pages=avenueLayout(world)
  pages.set(id,page.filter(f=>f.kind==='table'||f.kind==='terrace-rail'))
  try{avenueStreet(world,world.cells.get(id)!,batch,blocks,2,()=>{})}
  finally{pages.set(id,page)}
}

test('every terrace table in the city offers all its drawn chairs',()=>{
  assert.ok(tables.length>=50,`${tables.length} tables`)
  assert.equal(seats.length,tables.length*2+16+added.length)
  for(const t of tables){
    const own=seats.filter(s=>s.table===t.p)
    assert.equal(own.length,t.outdoor===dumkaVenue?4:2,String(t.p))
    for(const s of own){
      // The view runs from the cushion across the table to the opposite seat.
      const fx=Math.sin(s.yaw),fz=-Math.cos(s.yaw)
      assert.ok(Math.abs(fx*(t.p[0]-s.x)+fz*(t.p[1]-s.z)-(own.length===4?.78:.68))<1e-6)
      assert.ok(Math.abs(s.y-world.height(s.x,s.z)-cushion)<1e-6)
      // The glass stands on the table top, clear of the folded napkin and herb pot.
      const [cx,cy,cz]=s.cup
      assert.ok(Math.abs(cy-world.height(...t.p)-coasterTop)<1e-6)
      const c=Math.cos(t.angle),n=Math.sin(t.angle),u=(cx-t.p[0])*c+(cz-t.p[1])*n,v=-(cx-t.p[0])*n+(cz-t.p[1])*c
      assert.ok(Math.hypot(u,v)<t.plan.width/2-.06,`cup off the table ${u} ${v}`)
      assert.ok(Math.hypot(u,v)>.18)
      for(const {napkin:[a,b]} of t.plan.chairs)assert.ok(Math.hypot(u-a,v-b)>.15)
      // A pedestrian can stand beside the chair to sit down from there.
      const p=new Player(world)
      p.obstacle=(x,z,r)=>blocks.some(([a,b,d])=>Math.hypot(x-a,z-b)<r+d)
      const angles=Array.from({length:180},(_,i)=>i*Math.PI/90)
      const free=(a:number,r:number)=>p.free(s.x+Math.sin(a)*r,s.z+Math.cos(a)*r)
      assert.ok(angles.some(a=>free(a,.95)||free(a,1.2)))
      // In the narrow back aisle the centre chair becomes the closest
      // one on the last step. Verify selection as well as the outer approach.
      const spot=angles.some(a=>{
        return [.95,1.2,.72].some(r=>free(a,r)&&nearestSeat(world,[s.x+Math.sin(a)*r,s.z+Math.cos(a)*r])===s)
      })
      assert.ok(spot,`no approach to the chair at ${s.x} ${s.z}`)
    }
  }
})

test('both terrace runs keep the doors, arch ends and pedestrian aisles clear',()=>{
  const wall=city.buildings.find(b=>b.id===680080215)!.p
  const [x,z]=wall[14],[a,b]=wall[13],length=Math.hypot(a-x,b-z)
  const c=(a-x)/length,n=(b-z)/length
  const dumka=tables.filter(t=>t.outdoor===dumkaVenue)
  for(const {offset,width} of dumkaTerraces){
    const middle=length/2+offset
    const own=dumka.filter(t=>Math.abs((t.p[0]-x)*c+(t.p[1]-z)*n-middle)<width/2)
    assert.equal(own.length,4)
    for(const t of own){
      const u=(t.p[0]-x)*c+(t.p[1]-z)*n-middle,v=(t.p[1]-z)*c-(t.p[0]-x)*n
      assert.ok(Math.abs(u)+t.plan.width/2<width/2)
      for(const chair of t.plan.chairs){
        assert.ok(Math.abs(u+chair.u)+.32<width/2)
        assert.ok(v+chair.v-.32>.64&&v+chair.v+.32+.64<dumkaRailDepth-.28)
      }
    }
    // Walk both sides in 10 cm steps with the generated furniture loaded.
    const p=new Player(world)
    p.obstacle=(x,z,r)=>blocks.some(([a,b,d])=>Math.hypot(x-a,z-b)<r+d)
    assert.ok(blocks.some(([bx,bz])=>Math.hypot(bx-(x+c*(middle+Math.sign(offset)*width/2)-n*2),bz-(z+n*(middle+Math.sign(offset)*width/2)+c*2))<.28))
    for(const v of [.81,3.76])for(let u=middle-width/2+.65;u<=middle+width/2-.65;u+=.1){
      assert.ok(p.free(x+c*u-n*v,z+n*u+c*v),String([u,v]))
    }
  }
})

test('Dumka, Weekend and the bars pour beer, the cafes coffee',()=>{
  const dumka=seats.filter(s=>s.venue==='Думка')
  assert.equal(dumka.length,32)
  assert.ok(dumka.every(s=>s.drink==='beer'))
  assert.equal(drinkFor(world,dumkaVenue),'beer')
  assert.equal(drinkFor(world),'coffee')
  for(const t of tables){
    const retail=world.city.items.find(i=>i.node===t.outdoor)?.retail
    const want=t.outdoor===dumkaVenue||t.venue==='Уик-энд'||['bar','pub','biergarten'].includes(retail??'')?'beer':'coffee'
    assert.equal(drinkFor(world,t.outdoor),want,t.venue)
  }
})

test('a sip lifts the glass, drains it at the mouth and puts it back',()=>{
  assert.equal(lift(0),0);assert.equal(lift(sipTime),0);assert.equal(lift(sipTime/2),1)
  assert.equal(drained(.5,.1),0);assert.equal(drained(sipTime,.1),.1)
  let last=0
  for(let t=0;t<=sipTime;t+=.05){const d=drained(t,.1);assert.ok(d>=last);last=d}
})

test('sitting holds the player on the chair and standing returns to the approach',()=>{
  const seat=seats.find(s=>s.venue==='Думка')!
  const p=new Player(world)
  p.x=seat.x+1;p.z=seat.z;p.y=world.height(p.x,p.z)
  assert.ok(p.sit(seat))
  assert.equal(p.x,seat.x);assert.ok(Math.abs(p.yaw-seat.yaw)<=.341)
  p.tick(.1,1,0,false,false,false)
  assert.equal(p.x,seat.x);assert.equal(p.z,seat.z)
  assert.ok(p.stand())
  assert.equal(p.seat,undefined);assert.equal(p.x,seat.x+1);assert.equal(p.z,seat.z)
  p.drive=true
  assert.equal(p.sit(seat),false)
})

test('a seated pose carries the chair, sips and toasts over the wire',()=>{
  const base={type:'pose',seq:3,x:seats[0].x,y:1,z:seats[0].z,yaw:.4,model:-1,jump:false}
  assert.deepEqual(decode(JSON.stringify({...base,seat:7,sip:12,cheer:2})),{...base,seat:7,sip:12,cheer:2})
  // Standing poses stay as they were, and a car never sits.
  assert.deepEqual(decode(JSON.stringify(base)),base)
  assert.deepEqual(decode(JSON.stringify({...base,model:2,seat:7,sip:1})),{...base,model:2})
  for(const bad of [{seat:-1},{seat:1.5},{seat:'1'},{seat:99999}])assert.deepEqual(decode(JSON.stringify({...base,...bad,sip:1})),base)
  assert.deepEqual(decode(JSON.stringify({...base,seat:1,sip:1000,cheer:-1})),{...base,seat:1})
  assert.ok(seats.length<4096)
})

test('looking around cannot spin a resting drink or change the start of a toast',()=>{
  for(const drink of ['coffee','beer'] as const){
    const d=cafeDrink(),seat={...seats[0],drink}
    d.sit(seat)
    d.frame(0,seat.yaw,0)
    const rest=d.group.quaternion.clone()
    d.frame(.1,seat.yaw+1,-.6)
    assert.ok(rest.angleTo(d.group.quaternion)<1e-6)
    d.cheer()
    d.frame(0,seat.yaw+1,-.6)
    assert.ok(rest.angleTo(d.group.quaternion)<1e-6)
    d.frame(cheerTime,seat.yaw-1,0)
    assert.ok(rest.angleTo(d.group.quaternion)<1e-6)
    assert.deepEqual(d.group.position.toArray(),seat.cup)
  }
})

test('every toast closes without crossing and each rim touches a neighbour',()=>{
  for(const table of tables){
    const drinks=seats.filter(s=>s.table===table.p).map(s=>{
      const d=cafeDrink();d.sit(s);assert.ok(d.cheer());return d
    })
    const diameter=drinks[0].seat!.drink==='beer'?.086:.08
    for(let i=1;i<=32;i++){
      for(const d of drinks)d.frame(cheerTime/32,d.seat!.yaw,0)
      const rims=drinks.map(d=>d.group.localToWorld(d.grip.clone().set(0,d.seat!.drink==='beer'?.15:.072,0)))
      for(const [index,d] of drinks.entries()){
        const gap=Math.min(...drinks.filter(o=>o!==d).map(o=>o.group.position.distanceTo(d.group.position)))
        assert.ok(gap>=diameter-1e-6,String(gap))
        if(i===16){
          const rim=rims[index]
          const contact=Math.min(...rims.filter(o=>o!==rim).map(o=>rim.distanceTo(o)))
          assert.ok(Math.abs(contact-diameter)<1e-5)
          assert.ok(gap>contact)
          const [x,z]=d.seat!.outward
          const handle=d.grip.clone().applyQuaternion(d.group.quaternion)
          assert.ok(handle.x*z-handle.z*x>0)
          assert.ok((d.group.position.x-rim.x)*x+(d.group.position.z-rim.z)*z>0)
          assert.equal(d.sip(),'busy')
        }
      }
    }
    assert.equal(drinks[0].raise,0)
    assert.equal(drinks[0].sip(),'sip')
  }
})

test('seats2 keeps ordinary chair IDs and ignores stale terrace positions',()=>{
  const wire=wireSeats(seats)
  assert.equal(wire.length,164+seats.filter(s=>s.venue==='Уик-энд').length+added.length)
  for(let i=52;i<88;i++)assert.equal(wire[i],undefined)
  for(const chair of seats){
    const id=wire.indexOf(chair)
    assert.ok(id>=0)
    assert.equal(id>=132&&id<164,chair.venue==='Думка')
    assert.equal(id>=164,chair.venue==='Уик-энд'||added.includes(chair))
    assert.equal(seatAtPose(wire,{...chair,seat:id}),chair)
    assert.equal(seatAtPose(wire,{...chair,seat:id,x:chair.x+.25}),undefined)
    assert.equal(seatAtPose(wire,{...chair,seat:52}),undefined)
  }
})

test('Weekend serves beer outside without renumbering established cafe seats',()=>{
  const weekend=seats.filter(s=>s.venue==='Уик-энд')
  assert.ok(weekend.length>=2)
  const wire=wireSeats(seats)
  const prior=wireSeats(seats.filter(s=>s.venue!=='Уик-энд'&&!added.includes(s)))
  for(const [i,s] of prior.entries())assert.equal(wire[i],s)
  for(const seat of weekend){
    assert.equal(seat.drink,'beer')
    assert.ok(Math.hypot(seat.x-699.5,seat.z-984.71)<9)
    assert.equal(seatAtPose(wire,{...seat,seat:wire.indexOf(seat)}),seat)
  }
})

test('TRIBUNA has an accessible raised deck and appends four chairs after the existing terraces',()=>{
  const deck=world.approaches.find(a=>a.buildingId===164041875)!
  const {x,z,u,v,floor}=deck
  const point=(a:number,d:number):[number,number]=>[x+a*u-d*v,z+a*v+d*u]
  const visitor=new Player(world)
  for(let d=7.6;d>1.72;d-=.08){
    const p=point(0,d)
    assert.ok(visitor.free(...p),String(p))
    assert.ok(Math.abs(world.ground(...p)-world.ground(...point(0,d+.08)))<.17)
  }
  for(const s of [-1,1]){
    assert.ok(!visitor.free(...point(s*1.9,5.8)))
    assert.ok(!visitor.free(...point(s*2.4,3.8)))
    assert.ok(!visitor.free(...point(s*1.35,3.75)))
    // Keep the approaches to the neighbouring shop and double doors open.
    for(let d=.5;d<=7;d+=.1)assert.ok(visitor.free(...point(s*3.23,d)))
  }
  for(let a=-5;a<5;a+=.1)assert.ok(visitor.free(...point(a,7.5)))
  assert.equal(tribuna.length,4)
  assert.deepEqual(wireSeats(seats).slice(-added.length),added)
  assert.deepEqual(wireSeats(seats).slice(0,-added.length),wireSeats(seats.filter(s=>!added.includes(s))))
  for(const seat of tribuna){
    // Approach from the front, slightly inboard of the chair next to the rail.
    const offset=(seat.x-x)*u+(seat.z-z)*v
    const p=point(offset*.91,4.75)
    assert.ok(Math.abs(offset)+.23<2.4-.07)
    for(const other of tribuna)if(other!==seat)assert.ok(Math.hypot(seat.x-other.x,seat.z-other.z)>1.3)
    assert.ok(visitor.free(...p))
    assert.equal(nearestSeat(world,p),seat)
    assert.equal(world.ground(...p),floor)
    assert.equal(seat.y,floor+cushion)
    assert.equal(seat.cup[1],floor+coasterTop)
  }
})

test('photographed terrace rails stay beside the intended tables, with solid ends at every distance',()=>{
  const profiles=new Map([['lattice','Вулкан'],['balusters','Фиеста'],['canvas','Шелест'],['timber','Loft'],['flowers','Уик-энд'],['cream','Добра Кава'],['panel','Teplo']])
  const covered=new Set<string>()
  const pages=avenueLayout(world)
  for(const [id,page] of pages)for(const rail of page){
    if(rail.kind!=='terrace-rail'||!rail.rail)continue
    const {angle,p:[x,z]}=rail
    const name=profiles.get(rail.rail)
    const side=rail.rail==='flowers'
    const table=tables.find(t=>t.venue===name&&Math.hypot(x-t.p[0],z-t.p[1])<1.25)
    assert.ok(table,rail.rail)
    assert.ok(Math.abs(angle-table.angle-(side?Math.PI/2:0))<1e-6)
    covered.add(rail.rail)
    pages.set(id,[rail])
    try{
      for(const lod of [0,1,2]){
        const hits:Blocker[]=[]
        avenueStreet(world,world.cells.get(id)!,{...batch,rod(){}} as Batch,hits,lod,()=>{})
        for(let i=-2;i<=2;i++){
          const a=x+i*.5*Math.cos(angle),b=z+i*.5*Math.sin(angle)
          assert.ok(hits.some(([u,v,r])=>Math.hypot(u-a,v-b)<r))
          assert.ok(!world.wall(a,b,.32))
          const {d,edge}=world.street(a,b,false,true)
          assert.ok(edge&&d>edge.r.w/2+.5)
        }
      }
    }finally{pages.set(id,page)}
  }
  assert.deepEqual(covered,new Set(profiles.keys()))
})

test('Sir Lancelot stays clear of the cross path and the long footway',()=>{
  const tent=world.approaches.find(a=>a.buildingId===1498754240&&a.solids.length===13)!
  assert.ok(tent)
  for(const id of [162944461,360998644]){
    const p=city.roads.find(r=>r.id===id)!.p
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],[u,v]=p[i]
      for(let j=0;j<=100;j++)assert.ok(!tent.blocked(x+(u-x)*j/100,z+(v-z)*j/100,.9))
    }
  }
  assert.equal(tentSeats.length,8)
  const visitor=new Player(world)
  for(const seat of tentSeats){
    const p:[number,number]=[seat.x-tent.v,seat.z+tent.u]
    assert.ok(visitor.free(...p),String(p))
    assert.equal(nearestSeat(world,p),seat)
    assert.ok(world.wall(...seat.table,.3))
  }
  const [a,d]=tent.solids[0],{x,z,u,v}=tent
  assert.ok(world.wall(x+a*u-d*v,z+a*v+d*u,.3))
  assert.ok(!world.wall(x+a*u-(d-3)*v,z+a*v+(d-3)*u,.3))
})

test('Jobs Cafe keeps the stair aisle, chair approaches and bicycle rack clear',()=>{
  const jobs=seats.filter(s=>s.venue==='Jobs Cafe')
  assert.equal(jobs.length,8)
  assert.deepEqual(wireSeats(seats).slice(0,-8),wireSeats(seats.filter(s=>s.venue!=='Jobs Cafe')))
  const deck=world.approaches.find(a=>a.buildingId===60908531&&a.steps?.count===0)!
  const {x,z,u,v,floor}=deck
  const point=(a:number,d:number):[number,number]=>[x+a*u-d*v,z+a*v+d*u]
  assert.ok(Math.hypot(x-1517.48,z-839.87)<.05,'south wall of the parking wing')
  const visitor=new Player(world)
  for(let d=6.4;d>1;d-=.08){
    assert.ok(visitor.free(...point(0,d)))
    assert.ok(Math.abs(world.ground(...point(0,d))-world.ground(...point(0,d+.08)))<.16)
  }
  for(const side of [-1,1]){
    assert.ok(!visitor.free(...point(side*3,3.65)))
    assert.ok(!visitor.free(...point(side*7.2,2)))
  }
  assert.ok(!deck.blocked(1518.45,847.21,.8),'bike rack n3843488663')
  for(const seat of jobs){
    const p:[number,number]=[seat.x-v,seat.z+u]
    assert.ok(visitor.free(...p))
    assert.equal(nearestSeat(world,p),seat)
    assert.equal(world.ground(...p),floor)
    assert.equal(seat.cup[1],floor+coasterTop)
    assert.ok(world.wall(...seat.table,.3))
  }
})
