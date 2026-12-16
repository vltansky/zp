import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {distance,inside,nearest,World} from '../src/geography.ts'
import {avenueTower,plaza,plantings,pavedAtPoliak} from '../src/aprilPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const w=new World(city)
const building=(id:number)=>city.buildings.find(b=>b.id===id)!

test('the eight-storey pair stands on opposite sides of Sobornyi at the downhill end of the square',()=>{
  const right=avenueTower(building(92417267))!
  const left=avenueTower(building(312042971))!
  assert.equal(right.number,'171А')
  assert.equal(left.number,'214')
  assert.equal(avenueTower(building(87150230)),undefined)
  assert.equal(avenueTower(building(91461846)),undefined)
  assert.equal(avenueTower(building(163559970)),undefined)
  for(const t of [left,right]){
    assert.equal(t.storeys,8)
    assert.equal(t.foot.length,4)
    assert.ok(inside(...t.center,t.foot))
    assert.ok(w.wall(...t.center,.1))
    const [x,z]=t.center
    const depth=Math.hypot(x-69,z+478)
    assert.ok(depth>130&&depth<157)
    for(const [i,p] of t.foot.entries()){
      const len=distance(p,t.foot[(i+1)%4])
      assert.ok(len>=15&&len<19)
    }
  }
  const [x,z]=right.center
  assert.ok(left.center[0]>x&&left.center[1]<z)
  assert.ok(distance(left.center,right.center)>57&&distance(left.center,right.center)<68)
  const p=building(92417267).p
  assert.deepEqual(right.foot.slice(0,3),p.slice(0,3))
  assert.ok(distance(right.foot[3],nearest(...right.foot[3],p[14],p[0]))<.01)
})

test('both fountains sit on paving with adjacent planting beds away from the road',()=>{
  const fountains=city.items.filter(i=>i.type==='fountain'&&pavedAtPoliak(...i.p))
  assert.equal(fountains.length,2)
  assert.equal(plaza.length,2)
  for(const {p} of fountains){
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      assert.ok(pavedAtPoliak(p[0]+2.55*Math.sin(a),p[1]+2.55*Math.cos(a)))
    }
  }
  for(const [x,z] of plantings) {
    assert.equal(w.wall(x,z,1),false)
    assert.ok(w.street(x,z,true,true).d>1.2)
    assert.ok(fountains.every(f=>distance(f.p,[x,z] as Point)>4.3))
  }
})

test('the square has a clear sightline to the cupolas, fading continuously to normal haze',async()=>{
  const {aprilHaze}=await import('../src/aprilPlan.ts')
  const first=aprilHaze(69,-478)
  assert.ok(first>=.5&&first<.78)
  assert.ok(aprilHaze(576,-54)<.8)
  assert.ok(aprilHaze(326,-269)<.8)
  assert.equal(aprilHaze(36,-166.5),1)
  assert.equal(aprilHaze(-380,180),1)
  for(let z=-502;z< -166;z++){
    const a=aprilHaze(83,z),b=aprilHaze(83,z+1)
    assert.ok(Math.abs(a-b)<.005)
  }
})

test('212 keeps its uphill gable and three projecting dormers clear of the sloping footway',async()=>{
  const {theatreSection}=await import('../src/aprilPlan.ts')
  const house=building(680080215)
  const end=theatreSection(house,1,w.height)!
  const long=theatreSection(house,0,w.height)!
  assert.equal(theatreSection(building(91461846),0,w.height),undefined)
  assert.equal(theatreSection(house,3,w.height),undefined)
  assert.equal(end.top,long.top)
  assert.ok(end.top-w.height(...house.p[0])>=18.5)
  assert.ok(end.top-w.height(...house.p[0])<20.3)
  assert.equal(long.gables.length,3)
  assert.ok(long.gables.every(x=>x>4&&x<distance(house.p[0],house.p[15])-4))
})

test('fountain rim spans the photo width and leaves a walkable ring on the paved square',async()=>{
  const {buildLandmarkObstacles}=await import('../src/landmark-collision.ts')
  const hit=buildLandmarkObstacles(city)
  const items=city.items.filter(i=>i.type==='fountain'&&pavedAtPoliak(...i.p))
  assert.equal(items.length,2)
  for(const {p:[x,z]} of items)for(let i=0;i<24;i++){
    const dx=Math.cos(i*Math.PI/12),dz=Math.sin(i*Math.PI/12)
    assert.ok(hit(x+4.23*dx,z+4.23*dz,.01))
    assert.ok(!hit(x+5.05*dx,z+5.05*dz,.32))
    assert.ok(pavedAtPoliak(x+5.05*dx,z+5.05*dz))
  }
})

test('the archival route kiosk occupies its shell and leaves the serving apron free',async()=>{
  const {aprilKiosk,aprilKioskApron,aprilKioskPoint}=await import('../src/aprilPlan.ts')
  const {buildLandmarkObstacles}=await import('../src/landmark-collision.ts')
  const hit=buildLandmarkObstacles(city)
  for(const u of [-1.53,0,1.53]){
    assert.ok(hit(...aprilKioskPoint(u,1.19),.03))
    assert.ok(!hit(...aprilKioskPoint(u,1.7),.31))
  }
  assert.ok(inside(...aprilKioskPoint(0,7.55),aprilKioskApron))
  const road=w.street(...aprilKiosk.center,false,true)
  assert.equal(road.edge?.r.id,36577543)
  assert.ok(road.d>8&&road.d<16)
  assert.ok(!hit(...nearest(...aprilKiosk.center,road.edge!.a,road.edge!.b),1.3))
})
