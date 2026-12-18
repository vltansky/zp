import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {World, nearest, distance} from '../src/geography.ts'
import {paths} from '../src/paths.ts'
import type {City,Point} from '../src/types.ts'
const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
test('each modelled door has a continuous spur from the exact landing to the courtyard drive',()=>{
  const roads=city.roads.filter(r=>r.id===528866314)
  const walks:Point[][]=[]
  let line:Point[]=[]
  paths({save(){},restore(){},translate(){},rotate(){},fillRect(){},
    beginPath(){line=[]},moveTo(x:number,z:number){line.push([x,z])},lineTo(x:number,z:number){line.push([x,z])},
    closePath(){},fill(){},stroke(){walks.push(line)}} as unknown as CanvasRenderingContext2D,world)
  const doors=world.approaches.filter(a=>Math.abs(a.x)<15&&a.z< -120&&a.z> -163)
  assert.equal(doors.length,3)
  for(const a of doors){
    const from:Point=[a.x,a.z]
    assert.ok(walks.some(w=>distance(from,w[0])<.05&&roads.some(r=>r.p.some((p,i)=>i&&distance(w.at(-1)!,nearest(...w.at(-1)!,r.p[i-1],p))<1.9))),JSON.stringify(from))
  }
})

test('a narrow continuous walk rounds the inside elbow and reaches all porch spurs',()=>{
  const walks:Point[][]=[]
  let line:Point[]=[]
  paths({save(){},restore(){},translate(){},rotate(){},fillRect(){},
    beginPath(){line=[]},moveTo(x:number,z:number){line.push([x,z])},lineTo(x:number,z:number){line.push([x,z])},
    closePath(){},fill(){},stroke(){walks.push(line)}} as unknown as CanvasRenderingContext2D,world)
  const walls=city.buildings.find(b=>b.id===138150860)!.p
  const doors=world.approaches.filter(a=>a.buildingId===138150860)
  assert.ok(walks.some(w=>distance(w[0],walls[0])<3&&distance(w.at(-1)!,walls[2])<3&&
    doors.every(d=>w.some((p,i)=>i&&distance([d.x,d.z],nearest(d.x,d.z,w[i-1],p))<2.7))))
})

test('the northwest 4A approach line has three clear legs and ends on the mapped loop',()=>{
  const axis=world.street(-66.35,-160.77,false,true).edge!
  assert.equal(axis.r.id,-164372305)
  for(const q of [axis.a,axis.b]){
    const r=city.roads.find(road=>road.id===528866314)!
    assert.ok(r.p.some((p,i)=>i&&distance(q,nearest(...q,p,r.p[i-1]))<.1))
  }
  for(const [x,z] of [[-41.454,-159.9775],[-50.9132,-148.2815],[-60.668,-136.22]]){
    for(let h=1;h<=20;h+=.25)assert.ok(!world.wall(x-.77754*h,z-.62884*h,.32))
  }
})

test('the passage under the grapevine has solid uprights and a clear footway',()=>{
  const at=(x:number,z:number):Point=>[-7.39+.78258*x-.62255*z,-164.88+.62255*x+.78258*z]
  for(const u of [1.02,3.77,6.52]){
    assert.equal(world.wall(...at(u,4.3),.29),true)
    assert.equal(world.wall(...at(u,2.4),.4),false)
  }
})

test('the lane runs just beyond the school-facing planting strip and meets the street',()=>{
  const lane=world.city.roads.find(r=>r.id===1451573413)!
  const wall=city.buildings.find(b=>b.id===138150860)!.p
  for(const t of [.125,.33,.55,.91]){
    const q:Point=[wall[5][0]*(1-t)+wall[4][0]*t,wall[5][1]*(1-t)+wall[4][1]*t]
    const curb=distance(q,nearest(...q,lane.p[0],lane.p[1]))-lane.w/2
    assert.ok(curb>2.85&&curb<4.05,'near curb at '+curb+' m')
  }
  const street=world.street(...lane.p[0],true,true)
  assert.equal(street.edge?.r.id,31960621)
  assert.ok(street.d<.04)
})
