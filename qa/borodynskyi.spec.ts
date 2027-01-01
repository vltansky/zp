import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {borodynskyiPanels} from '../src/borodynskyiPanels.ts'
import {schools} from '../src/schoolSites.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {distance, inside, isDrive, nearest} from '../src/geography.ts'
import type {Point} from '../src/types.ts'

const {city,world}=surveyWorld
const [left,top]=city.bounds

test('the playable map reaches the Borodinskyi market and the whole of Shchaslyva street',()=>{
  assert.ok(left<= -4650&&top<= -5270)
  assert.ok(city.terrain.x<left&&city.terrain.z<top)
  const buildings=new Map(city.buildings.map(b=>[b.id,b]))
  assert.equal(buildings.get(154157904)?.name,'Бородинський ринок')
  assert.equal(buildings.get(154154981)?.levels,9)
  assert.equal(buildings.get(725956111)?.levels,16)
  assert.equal(buildings.get(154159415)?.amenity,'school')
  for(const id of [117347689,117362576,117335821,337659353])assert.ok(buildings.has(id),String(id))
})

test('the shop at Ladozka 18 keeps one storey, its mapped walls and a clear approach',()=>{
  const raw=city.buildings.find(b=>b.id===310983653)!
  const tenant=city.items.find(i=>i.node===3677328338)!
  assert.ok(inside(...tenant.p,raw.p))
  for(const scene of [world,packedWorld.world]){
    const shop=scene.city.buildings.find(b=>b.id===raw.id)!
    assert.deepEqual(shop.p,raw.p)
    const style=buildingStyle(shop)
    assert.equal(style.levels,1)
    assert.ok(style.flat&&style.rise>4&&style.rise<6)
    assert.ok(scene.wall(-2847,-4024,.35))
    assert.ok(!scene.wall(-2868,-3994,.35))
    assert.ok(!scene.wall(-2871.22,-3989.71,1))
  }
})

test('Shchaslyva is driveable across the former west edge at x -4114',()=>{
  const road=city.roads.find(r=>r.id===56227130)!
  assert.ok(isDrive(road))
  assert.ok(road.p.some(([x])=>x < -4500)&&road.p.some(([x])=>x> -4114))
  for(const [i,b] of road.p.slice(1).entries()){
    const a=road.p[i]
    const n=Math.ceil(distance(a,b)/4)
    for(let j=0;j<=n;j++){
      const p:Point=[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]
      assert.ok(!world.wall(...p,1)&&!world.wet(...p),p.join())
    }
  }
})

test('a driveable street serves the market north of the former edge at z -4820',()=>{
  const market=city.buildings.find(b=>b.id===154157904)!
  const c:Point=[market.p.reduce((s,p)=>s+p[0],0)/market.p.length,market.p.reduce((s,p)=>s+p[1],0)/market.p.length]
  assert.ok(c[1]< -4820)
  const gap=Math.min(...city.roads.filter(isDrive).flatMap(r=>r.p.slice(1).map((b,i)=>distance(c,nearest(...c,r.p[i],b)))))
  assert.ok(gap<90,String(gap))
})

test('the seven mapped play sites have equipment and the church gate stays open',()=>{
  const scene=packedWorld.world
  const plots=new Map(scene.city.details!.map(d=>[d.id,d]))
  for(const ref of ['w1191313460','w154141725','w339755055','n1082302459','n8277571567','n8278605134','n8283470616']){
    const id='osm/'+ref
    const gear=plots.get(id)?.play
    assert.ok(gear?.length,id)
    for(const {x,z} of gear)assert.ok(!world.wall(x,z,.2)&&!world.wet(x,z),id)
  }
  const gate:Point=[-2889.04,-5133.1]
  assert.ok(!scene.wall(...gate,.65))
  for(const id of ['osm/w475887516#0','osm/w475887517#0']){
    const p=plots.get(id)!.p
    assert.ok(p.some(q=>distance(q,gate)<4))
    for(const [i,q] of p.slice(1).entries())assert.ok(distance(gate,nearest(...gate,p[i],q))>1.25)
  }
})

test('the market turnaround and the walk from the stop to the church stay clear',()=>{
  const scene=packedWorld.world
  for(const id of [186865342,725972186,154157923,475887511,475887514]){
    const road=city.roads.find(r=>r.id===id)!
    const walk=road.type==='footway'
    for(const [i,[x,z]] of road.p.slice(1).entries()){
      const [u,v]=road.p[i],dx=x-u,dz=z-v,l=Math.hypot(dx,dz),n=Math.ceil(l/(walk?.25:1))
      for(let j=0;j<=n;j++){
        const a=u+dx*j/n,b=v+dz*j/n
        // The market stop post occupies the centre line. Keep the entire
        // pedestrian disc inside the surveyed sidewalk when passing it.
        const shift=walk?road.w/2-.4:0
        assert.ok([0,shift,-shift].some(d=>!scene.wall(a-d*dz/l,b+d*dx/l,walk?.4:.95)),[id,a,b].join())
      }
    }
  }
})

test('the glazed market hall has a paved approach between the annex and the counters',()=>{
  const scene=packedWorld.world
  const hall=scene.city.buildings.find(b=>b.id===154157904)!
  assert.equal(hall.levels,1)
  const apron=scene.city.areas.find(a=>a.id===-154157904)
  assert.equal(apron?.use,'forecourt')
  const [x,z]=hall.p[2]
  const at=(s:number,d:number):Point=>[x-.57*s+.822*d,z+.822*s+.57*d]
  for(const s of [12,16])assert.ok(scene.wall(...at(s,8),.3))
  assert.ok(scene.wall(...at(29.75,6.05),.12))
  assert.ok(!scene.wall(...at(27.9,4.2),.5))
  for(let d=1;d<=28;d+=.5){
    const p=at(31,d)
    assert.ok(!scene.wall(...p,.6)&&!scene.wet(...p),p.join())
  }
})

test('the market name faces the turnaround above the glass at every detail level',async()=>{
  const {render}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {cap} from './src/roofline.ts'
    import {batches} from './src/masonry.ts'
    export function render(building,lod){
      const b=batches()
      const ok=buildingHooks.get(building.id).replace({building,lod,b,cap,elevation:()=>0})
      return {ok,sign:b.sign.positions,glass:b.glass.positions.length}
    }`)
  const hall=packedWorld.world.city.buildings.find(b=>b.id===154157904)!
  const [x,z]=hall.p[2]
  for(const lod of [0,1,2]){
    const {ok,sign,glass}=render(hall,lod)
    assert.ok(ok)
    assert.equal(sign.length,'БОРОДИНСЬКИЙРИНОК'.length*12)
    if(lod<2)assert.ok(glass>0)
    for(let i=0;i<sign.length;i+=3){
      const dx=sign[i]-x,dz=sign[i+2]-z
      assert.ok(Math.abs(-.57*dx+.822*dz-31)<5.3)
      assert.ok(.822*dx+.57*dz>0&&sign[i+1]>7.5)
    }
  }
})

test('four school sites keep their own numbers and the 480A blocks retain nine panel rows',()=>{
  const blocks=new Map(packedWorld.world.city.buildings.map(b=>[b.id,b]))
  for(const [id,n] of [[91462310,69],[22206015,96],[87141213,100],[154159415,109]]){
    const style=buildingStyle(blocks.get(id)!)
    assert.equal(schools.get(id),n)
    assert.ok(style.publicHall&&!style.domesticBalconies)
  }
  assert.equal(new Set(borodynskyiPanels).size,26)
  for(const id of borodynskyiPanels){
    const s=buildingStyle(blocks.get(id)!)
    assert.deepEqual([s.levels,s.block],[9,'panel'],String(id))
  }
})

test('the low wings, numbered tower storeys and courtyard landing survive all mesh levels',async()=>{
  const {sample}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {doorways} from './src/doorways.ts'
    import {batches} from './src/masonry.ts'
    export function sample(building,lod,top){
      const b=batches(),doors=[],caps=[]
      doorways.set(b,doors)
      const hooks=buildingHooks.get(building.id)
      const result=(hooks.shell??hooks.facade)({building,lod,b,top,y:0,bottom:-1,ring:building.p.slice().reverse(),
        cap:(_,p,h)=>caps.push(h),tint:0x888888})
      return {result,doors,caps,finite:b.plain.positions.every(Number.isFinite)}
    }`)
  const scene=packedWorld.world
  const school=scene.city.buildings.find(b=>b.id===91462310)!
  const tower=scene.city.buildings.find(b=>b.id===725956111)!
  const apron=scene.city.areas.find(a=>a.id===-school.id)!
  const a=scene.approaches.find(a=>a.buildingId===school.id)!
  assert.equal(apron.use,'forecourt')
  assert.ok(a.u<0&&a.v<0)
  let previous=-Infinity
  for(let d=10;d>.38;d-=.1){
    const x=a.x-a.v*d,z=a.z+a.u*d
    assert.ok(inside(x,z,apron.p)&&!scene.wall(x,z,.34)&&!scene.wet(x,z))
    const level=scene.ground(x,z)
    assert.ok(level-previous<.21||previous===-Infinity,String(d))
    previous=level
  }
  assert.ok(Math.abs(previous-a.floor)<.01)
  for(const lod of [0,1,2]){
    const s=sample(school,lod,11)
    assert.ok(s.result&&s.finite)
    assert.deepEqual(s.caps,[11,6.95,4.14,4.14,4.14,4.14])
    assert.equal(s.doors.length,1)
    const [door]=s.doors
    assert.ok(Math.hypot(door.x-a.x+.2*a.v,door.z-a.z-.2*a.u)<.01)
    const t=sample(tower,lod,49.46)
    assert.ok(!t.result&&t.finite&&t.caps.length===1&&t.caps[0]>51&&t.caps[0]<52)
  }
})

test('the new school gates reach a single courtyard door and the Elint posts are solid',async()=>{
  const {draw}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {doorways} from './src/doorways.ts'
    import {batches} from './src/masonry.ts'
    export function draw(building,lod){
      const b=batches(),doors=[],roofs=[]
      doorways.set(b,doors)
      buildingHooks.get(building.id).shell({building,lod,b,top:14,y:0,bottom:-1,
        elevation:()=>0,cap:(_,ring,h)=>roofs.push(h)})
      return {doors,roofs,finite:b.plain.positions.every(Number.isFinite)}
    }`)
  const scene=packedWorld.world
  for(const id of [22206015,87141213,154159415]){
    const school=scene.city.buildings.find(b=>b.id===id)!
    for(const lod of [0,1,2]){
      const {doors,roofs,finite}=draw(school,lod)
      assert.ok(finite&&roofs.length===5&&Math.max(...roofs)===14)
      assert.equal(doors.length,1)
      const [door]=doors
      const at=(d:number,s=0):Point=>[door.x+door.nx*(d-.2)+door.nz*s,door.z+door.nz*(d-.2)-door.nx*s]
      if(id===22206015){
        for(const s of [-2.85,2.85])assert.ok(scene.wall(...at(2.25,s),.15))
        assert.ok(scene.wall(...at(2.25),.95))
        assert.ok(Math.abs(scene.ground(...at(.8))-scene.ground(...at(5))-.9)<.07)
      }
      const road=scene.city.roads.find(r=>r.id===-id)
      if(id!==154159415){
        assert.equal(road?.type,'footway')
        assert.ok(distance(road!.p[1],at(id===22206015?59:48))<.05)
      }
      for(let d=.5;d<=(id===22206015?59:id===87141213?48:16);d+=.25)
        assert.ok(!scene.wall(...at(d),.36)&&!scene.wet(...at(d)),[id,lod,d].join())
    }
  }
})

test('the sixteen Renesans buildings share four levels and light walls, excluding the club house',()=>{
  for(const w of [world,packedWorld.world]){
    const houses=w.city.buildings.filter(b=>b.name?.startsWith('ЖК Ренесанс (буд '))
    assert.equal(houses.length,16)
    for(const b of houses){
      const s=buildingStyle(b)
      assert.equal(b.number,'27')
      assert.equal(s.levels,4)
      assert.equal(s.brick,false)
      assert.equal(s.tiled,false)
      assert.equal(s.tint,0xeee6d7)
      assert.equal(b.roof,'gabled')
      assert.deepEqual(b.p,city.buildings.find(q=>q.id===b.id)?.p)
    }
    const club=w.city.buildings.find(b=>b.id===1222461781)!
    assert.equal(club.levels,6)
    assert.notEqual(club.colour,'#eee6d7')
  }
})
