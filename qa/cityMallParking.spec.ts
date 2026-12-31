import assert from 'node:assert/strict'
import test from 'node:test'
import {distance,inside,nearest} from '../src/geography.ts'
import {withCityMallParking} from '../src/places/scenery/cityMallParking.ts'
import {frame} from '../src/mapDetail.ts'
import {packedWorld} from './packedWorld.ts'

test('City Mall on Zaporizka keeps inner rows, both shop approaches and the cross-aisle clear',()=>{
  const {world,city}=packedWorld
  const lot=world.city.areas.find(a=>a.parking?.id===199519500)!
  const cars=lot.parking!.cars
  const old=city.areas.find(a=>a.parking?.id===199519500)!.parking!.cars
  assert.deepEqual(cars.slice(0,old.length),old)
  assert.equal(withCityMallParking(world.city),world.city)
  const rows=cars.slice(old.length)
  assert.equal(rows.length,96)
  const roads=world.city.roads.filter(r=>r.p.some(([x,z])=>Math.hypot(x-3430,z-3500)<160))
  assert.ok(roads.some(r=>r.id===860828932))
  const sides=new Set<number>()
  for(const [x,z,yaw] of rows){
    assert.ok(inside(x,z,lot.p))
    assert.ok(world.near(x,z).parked.some(c=>c.x===x&&c.z===z))
    let aligned=false
    for(const r of roads)for(let i=1;i<r.p.length;i++){
      const a=r.p[i-1],b=r.p[i],d=distance([x,z],nearest(x,z,a,b))
      assert.ok(d>r.w/2+2.6,String(r.id))
      if(Math.abs(d-5.3)<.01&&Math.abs((b[0]-a[0])*Math.cos(yaw)-(b[1]-a[1])*Math.sin(yaw))<.01){
        aligned=true
        sides.add(r.id)
      }
    }
    assert.ok(aligned)
    for(const [u,v] of cars){
      if(x===u&&z===v)continue
      const along=(x-u)*Math.cos(yaw)-(z-v)*Math.sin(yaw)
      const across=(x-u)*Math.sin(yaw)+(z-v)*Math.cos(yaw)
      assert.ok(Math.abs(along)>4.8||Math.abs(across)>2.1)
    }
  }
  assert.equal(sides.size,6)
})

test('the shared Auchan stop faces the shop-side aisle and leaves the minibus layover separate',()=>{
  const {world,city}=packedWorld
  const patched=withCityMallParking(city)
  assert.equal(withCityMallParking(patched),patched)
  const stops=world.city.items.filter(n=>n.type==='bus_stop'&&distance(n.p,[3444,3510])<100)
  assert.deepEqual(stops.map(n=>n.node),[-30758731])
  const s=world.near(3446,3511).covers.find(d=>d.id==='stop/-30758731')!
  const at=frame(s),p=s.p[0],{edge,q,d}=world.street(...p,false,true)
  assert.equal(edge?.r.id,355160887)
  assert.ok(distance(p,[3446,3511])<.2)
  assert.ok(distance(at(0,d),q)<.05)
  assert.ok(world.wall(...p,.12))
  for(const side of [-1,1])for(let t=-1;t<d;t+=.25){
    const [x,z]=at(side,t)
    assert.ok(!world.wall(x,z,.35))
    assert.ok(world.near(x,z).parked.every(c=>Math.hypot(c.x-x,c.z-z)>3))
  }
})
