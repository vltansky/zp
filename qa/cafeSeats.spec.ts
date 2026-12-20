import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {dumkaVenue} from '../src/dumkaTerraces.ts'
import {cafeSeats,chairOffset,cushion,drinkFor,nearestSeat,tableTop} from '../src/cafeSeats.ts'
import {cafeDrink,cheerTime,drained,lift,sipTime} from '../src/cafeDrink.ts'
import {decode} from '../src/cityWire.ts'
import {Player} from '../src/motion.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const tables=[...avenueLayout(world).values()].flat().filter(f=>f.kind==='table')
const seats=cafeSeats(world)

test('every terrace table in the city offers both of its drawn chairs',()=>{
  assert.ok(tables.length>=50,`${tables.length} tables`)
  assert.equal(seats.length,tables.length*2)
  for(const t of tables){
    const own=seats.filter(s=>Math.hypot(s.x-t.p[0],s.z-t.p[1])<chairOffset+.01)
    assert.equal(own.length,2,String(t.p))
    for(const s of own){
      // The view runs from the cushion across the table centre.
      const fx=Math.sin(s.yaw),fz=-Math.cos(s.yaw)
      assert.ok(Math.abs(fx*(t.p[0]-s.x)+fz*(t.p[1]-s.z)-chairOffset)<1e-6)
      assert.ok(Math.abs(s.y-world.height(s.x,s.z)-cushion)<1e-6)
      // The glass stands on the table top, clear of the drawn cup and vase.
      const [cx,cy,cz]=s.cup
      assert.ok(Math.abs(cy-world.height(...t.p)-tableTop)<1e-6)
      const c=Math.cos(t.angle),n=Math.sin(t.angle),u=(cx-t.p[0])*c+(cz-t.p[1])*n,v=-(cx-t.p[0])*n+(cz-t.p[1])*c
      assert.ok(Math.abs(u)<.37&&Math.abs(v)<.37,`cup off the table ${u} ${v}`)
      const side=Math.sign(u)
      assert.ok(Math.hypot(u-side*.22,v-side*.08)>.15&&Math.abs(u)>.15)
      // A pedestrian can stand beside the chair to sit down from there.
      const p=new Player(world)
      const spot=[...Array(16).keys()].some(i=>{
        const a=i/16*Math.PI*2
        return [.95,1.2].some(r=>p.free(s.x+Math.sin(a)*r,s.z+Math.cos(a)*r)&&nearestSeat(world,[s.x+Math.sin(a)*r,s.z+Math.cos(a)*r])!==undefined)
      })
      assert.ok(spot,`no approach to the chair at ${s.x} ${s.z}`)
    }
  }
})

test('Dumka and the bars pour beer, the cafes coffee',()=>{
  const dumka=seats.filter(s=>s.venue==='Думка')
  assert.equal(dumka.length,12)
  assert.ok(dumka.every(s=>s.drink==='beer'))
  assert.equal(drinkFor(world,dumkaVenue),'beer')
  assert.equal(drinkFor(world),'coffee')
  for(const t of tables){
    const retail=world.city.items.find(i=>i.node===t.outdoor)?.retail
    const want=t.outdoor===dumkaVenue||['bar','pub','biergarten'].includes(retail??'')?'beer':'coffee'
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
  assert.equal(p.x,seat.x);assert.equal(p.yaw,seat.yaw)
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

test('a toast raises the glass to the table centre, where the facing glass meets it',()=>{
  const seat=seats.find(s=>s.venue==='Думка')!,other=seats.find(s=>s!==seat&&Math.hypot(s.x-seat.x,s.z-seat.z)<chairOffset*2+.01)!
  const at=(s:typeof seat,dt:number)=>{
    const d=cafeDrink();d.sit(s);assert.ok(d.cheer());d.frame(dt,s.yaw,0);return {d,p:d.group.position.clone()}
  }
  // 0.98 s: still raised, after the tap.
  const a=at(seat,.98),b=at(other,.98)
  // Rim to rim: two 4.3 cm mugs whose centres are just under 9 cm apart.
  assert.ok(a.p.distanceTo(b.p)<.1&&a.p.distanceTo(b.p)>.05,String(a.p.distanceTo(b.p)))
  assert.equal(a.d.cheers,1)
  assert.equal(a.d.sip(),'busy')
  a.d.frame(cheerTime,seat.yaw,0)
  assert.equal(a.d.raise,0)
  assert.equal(a.d.sip(),'sip')
  assert.equal(a.d.sips,1)
})
