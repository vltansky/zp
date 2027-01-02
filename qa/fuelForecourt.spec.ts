import {surveyWorld} from './surveyWorld.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {inArea,inside} from '../src/geography.ts'
import {visibleFronts,shopDoor} from '../src/storefronts.ts'
import {Player} from '../src/motion.ts'
import type {Point} from '../src/types.ts'

const {city,world}=surveyWorld
const stationId=1366547400
const service=city.roads.find(r=>r.id===1366547401)!

test('Sobornyi 17-V service lane is open to a car between both avenueside cuts',()=>{
  const p:Point[]=[[5571.8,5008.04],...service.p,[5559.7,5049]]
  const player=new Player(world)
  const apron=world.city.areas.find(a=>a.use==='forecourt'&&inArea(...service.p[2],a))
  assert.ok(apron,'the driveway leads to a paved forecourt')
  for(let i=1;i<p.length;i++){
    const [ax,az]=p[i-1],[bx,bz]=p[i]
    const yaw=Math.atan2(bx-ax,az-bz),steps=Math.ceil(Math.hypot(bx-ax,bz-az)*4)
    for(let j=0;j<=steps;j++){
      const x=ax+(bx-ax)*j/steps,z=az+(bz-az)*j/steps
      assert.ok(inArea(x,z,apron),'approaches and circulation stay on pavement')
      assert.ok(player.free(x,z,true,yaw),`lane blocked at ${x}, ${z}`)
    }
  }
})

test('canopy belongs to one cell and only the shop and fixtures block movement',()=>{
  const details=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.kind==='fuel_canopy')
  // The fifth stands by the dealer on Рекордна, from src/centre/worksPlan.ts.
  // The two on Charivna are at 54 and 64-А.
  // Eighth beside the taxi depot on Shkilna.
  // Ninth on Startova, by Virazhna.
  // Tenth on Zrazkova beside Demokratychna.
  // Reliefna and Yuvileinyi each contribute one fuel canopy.
  // The cashier on Domakha stands apart from its pump canopy.
  // Peremohy 90 has separate outlines for the canopy and cashier.
  // One on the riverfront and two in Pivdennyi.
  // Bratska, Portova and Khortytske shose.
  // The curved Shell canopy on Peremohy, 74.
  // Preobrazhenskoho 1-А, by Svitla.
  // Separate riverside office and tall green drum.
  // Peremohy 74-А, south of the curved canopy.
  // Morflotska 52-А, west of the long cashier.
  // Kontynent south of Baburka and OKKO on Khortytske shose 3-А.
  assert.equal(details.length,32)
  const roof=details.find(d=>d.id==='fuel/'+stationId)!.fuel!
  assert.equal(roof.fixtures.filter(f=>f.kind==='pump').length,3)
  for(const f of roof.fixtures)assert.ok(world.wall(...f.p,.32))
  assert.ok(world.wall(5508,5037,.32),'the attendant shop remains solid')
  assert.equal(world.city.buildings.filter(b=>b.id===stationId).length,1)
  for(const b of city.buildings.filter(b=>![stationId,162950535,354362946,450210520,516995485,1366547789,450211578,1366618236,339739541,379714256,355160902,113418402,113418405,112067854,782601947,490693639,434876760,1366551504].includes(b.id)&&['fuel','car_wash'].includes(b.amenity??''))){
    assert.deepEqual(world.city.buildings.find(a=>a.id===b.id)?.p,b.p,`unexpected change to ${b.id}`)
  }
})

test('Charivna 64-А retains one solid cashier and a paved lane between pump islands',()=>{
  const id=450210520
  const source=city.buildings.find(b=>b.id===id)!
  const shops=world.city.buildings.filter(b=>b.id===id)
  assert.equal(shops.length,1)
  assert.deepEqual(shops[0].p,source.p.slice(5,9))
  assert.ok(world.wall(8892,827,.32))
  const [store]=shops,fronts=visibleFronts(store)!
  assert.deepEqual([...fronts.keys()],[store.p[0]])
  const [shop]=fronts.get(store.p[0])!
  assert.equal(shop.name,'WOG')
  const [x,z]=store.p[0],[u,v]=store.p[3],length=Math.hypot(u-x,v-z)
  const door=shopDoor(shop)
  for(let d=.6;d<9;d+=.25)assert.ok(!world.wall(x+((u-x)*door-(v-z)*d)/length,z+((v-z)*door+(u-x)*d)/length,.32))
  const roofs=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.id==='fuel/'+id)
  assert.equal(roofs.length,1)
  assert.equal(roofs[0].fuel!.fixtures.length,3)
  for(const f of roofs[0].fuel!.fixtures)assert.ok(world.wall(...f.p,.32))
  const lane=world.city.roads.find(r=>r.id===763156085)!
  assert.ok(world.city.areas.some(a=>a.use==='forecourt'&&lane.p.every(p=>inArea(...p,a))))
})

test('additional canopies leave the service lane clear between solid pumps',()=>{
  const player=new Player(world)
  for(const id of [162950535,354362946]){
    const roofs=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.id==='fuel/'+id)
    assert.equal(roofs.length,1)
    for(const f of roofs[0].fuel!.fixtures)assert.ok(world.wall(...f.p,.32))
  }
  for(const id of [162950536,763057089,763057090,989314744,989314745,989314746,763156086,763156085,450208437,861227462,861227461,1366547790,304076397,355080650,983418954]){
    const p=world.city.roads.find(r=>r.id===id)!.p
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],dx=p[i][0]-x,dz=p[i][1]-z,n=Math.ceil(Math.hypot(dx,dz)*4)
      for(let k=0;k<=n;k++)assert.ok(player.free(x+dx*k/n,z+dz*k/n,true,Math.atan2(dx,-dz)),`${id} at ${i}/${k}`)
    }
  }
})

test('Charivna 54 has a separate cashier facing two islands across the service lane',()=>{
  const store=world.city.buildings.find(b=>b.id===516995485)!
  const [front]=visibleFronts(store)!.get(store.p[1])!
  assert.equal(front.name,'Укрнафта')
  const [[x,z],[u,v],,[a,b]]=store.p
  assert.ok(world.wall((x+a)/2,(z+b)/2,.32))
  const door=shopDoor(front)
  for(let d=.6;d<3;d+=.2)assert.ok(!world.wall(u+((x-u)*door-(z-v)*d)/10,v+((z-v)*door+(x-u)*d)/10,.32))
  const roofs=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.id==='fuel/'+store.id)
  assert.equal(roofs.length,1)
  assert.equal(roofs[0].fuel!.fixtures.length,2)
  for(const f of roofs[0].fuel!.fixtures)assert.ok(world.wall(...f.p,.32))
  const lane=world.city.roads.find(r=>r.id===861227462)!
  assert.ok(world.city.areas.some(a=>a.use==='forecourt'&&lane.p.every(p=>inArea(...p,a))))
})

test('Shkilna 4 keeps the taxi lot and workshop clear of the adjoining pump lanes',()=>{
  const source=city.buildings.find(b=>b.id===1366547789)!.p
  const shops=world.city.buildings.filter(b=>b.id===1366547789)
  assert.equal(shops.length,1)
  assert.deepEqual(shops[0].p,[source[0],source[1],source[6],source[7]])
  assert.ok(world.wall(3474,2518,.32))
  const roofs=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.id==='fuel/1366547789')
  assert.equal(roofs.length,1)
  assert.deepEqual(roofs[0].p,source.slice(2,6))
  assert.equal(roofs[0].fuel!.fixtures.length,3)
  for(const f of roofs[0].fuel!.fixtures)assert.ok(world.wall(...f.p,.32))
  const lane=world.city.roads.find(r=>r.id===1366547790)!
  assert.ok(world.city.areas.some(a=>a.use==='forecourt'&&lane.p.every(p=>inArea(...p,a))))
  const depot=world.city.buildings.find(b=>b.id===1311378343)!
  assert.equal(depot.type,'industrial')
  assert.deepEqual(depot.p,city.buildings.find(b=>b.id===depot.id)!.p)
  assert.ok(world.wall(3419,2498,.32))
  const lot=world.city.areas.find(a=>a.parking?.id===355080649)!
  assert.deepEqual(lot,city.areas.find(a=>a.parking?.id===355080649))
  assert.ok(lot.parking!.cars.some(([x,z])=>world.near(x,z).parked.some(c=>c.x===x&&c.z===z)))
})

test('Startova WOG keeps the access lane open under its roof and the cashier accessible',()=>{
  const id=450211578,store=world.city.buildings.find(b=>b.id===id)!
  const fronts=visibleFronts(store)!
  const [shop]=fronts.get(store.p[1])!
  assert.equal(shop.name,'WOG')
  const [x,z]=store.p[1],[u,v]=store.p[0],length=Math.hypot(u-x,v-z)
  const door=shopDoor(shop)
  for(let d=.6;d<9;d+=.25)assert.ok(!world.wall(x+((u-x)*door-(v-z)*d)/length,z+((v-z)*door+(u-x)*d)/length,.32))
  const roofs=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.id==='fuel/'+id)
  assert.equal(roofs.length,1)
  assert.equal(roofs[0].fuel!.fixtures.length,2)
  for(const f of roofs[0].fuel!.fixtures)assert.ok(world.wall(...f.p,.32))
  assert.ok(world.wall(10121,169,.32))
  const player=new Player(world)
  const p=world.city.roads.find(r=>r.id===450211579)!.p
  for(let i=1;i<p.length;i++){
    const [a,b]=p[i-1],[c,d]=p[i],yaw=Math.atan2(c-a,b-d)
    for(let j=0;j<=100;j++){
      const x=a+(c-a)*j/100,z=b+(d-b)*j/100
      if(Math.hypot(x-10114,z-158)<14)assert.ok(player.free(x,z,true,yaw),'service lane at '+x+','+z)
    }
  }
})

test('Zrazkova 2-Б keeps the cashier clear of the drive under the short arm',()=>{
  const lane=world.city.roads.find(r=>r.id===304061163)!
  const shop=world.city.buildings.find(b=>b.id===1366618236)!
  assert.equal(shop.levels,1)
  const [[x,z],[a,b],[c,d]]=shop.p
  assert.ok(Math.abs(Math.hypot(a-x,b-z)*Math.hypot(c-a,d-b)-64)<.1)
  assert.ok(world.wall((x+c)/2,(z+d)/2,.3))
  const details=[...world.cells.values()].flatMap(cell=>cell.details).filter(f=>f.id==='fuel/'+shop.id)
  assert.equal(details.length,1)
  for(const pump of details[0].fuel!.fixtures)assert.ok(world.wall(...pump.p,.25))
  const player=new Player(world)
  const apron=world.city.areas.find(f=>f.use==='forecourt'&&inArea(...lane.p[2],f))!
  let covered=false
  for(let i=1;i<=4;i++){
    const [u,v]=lane.p[i-1],[r,t]=lane.p[i],yaw=Math.atan2(r-u,v-t)
    const n=Math.ceil(Math.hypot(r-u,t-v)*4)
    for(let j=0;j<=n;j++){
      const px=u+(r-u)*j/n,pz=v+(t-v)*j/n
      if(i===2||i===3)assert.ok(inArea(px,pz,apron))
      if(inside(px,pz,details[0].p))covered=true
      assert.ok(player.free(px,pz,true,yaw),`car blocked at ${px},${pz}`)
      assert.ok(player.free(px,pz,false,yaw),`foot blocked at ${px},${pz}`)
    }
  }
  assert.ok(covered)
})

test('Morflotska 52-A keeps the cashier solid and both sides of the pump row open',()=>{
  const id=490693639
  const office=world.city.buildings.find(b=>b.id===id)!
  assert.equal(office.levels,1)
  assert.ok(world.wall(2995,-3587,.32))
  const roofs=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.id==='fuel/'+id)
  assert.equal(roofs.length,1)
  const roof=roofs[0].fuel!
  assert.equal(roof.fixtures.length,2)
  for(const f of roof.fixtures)assert.ok(world.wall(...f.p,.32))
  const player=new Player(world),c=Math.cos(roof.angle),s=Math.sin(roof.angle)
  for(const u of [3.5,15])for(let v=-3;v<roof.depth+3;v+=.2){
    const x=roof.p[0]+u*c-v*s,z=roof.p[1]+u*s+v*c
    assert.ok(!world.wall(x,z,.32))
    for(const yaw of [roof.angle,roof.angle+Math.PI])
      assert.ok(player.free(x,z,true,yaw),`blocked at ${x},${z}`)
  }
})
