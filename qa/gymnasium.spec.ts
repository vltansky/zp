import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {Face} from '../src/masonry.ts'
import type {Site} from '../src/landmarks.ts'
import {gymnasiumBuilding} from '../src/gymnasium.ts'
import {gymnasiumFence} from '../src/gymnasiumGrounds.ts'
import {at,local,campus,fenceRuns,entryGate,serviceGate,gymnasiumId,gymnasiumNumber,centre,portal,middle,schoolTrees,length,depth,plaque} from '../src/gymnasiumPlan.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {civicLabels,schools} from '../src/schoolSites.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {paved} from '../src/groundGrid.ts'
import {World} from '../src/geography.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const school=city.buildings.find(b=>b.id===gymnasiumId)!
const blocked=buildLandmarkObstacles(city)

// Records Face calls as triangles per shared batch, plus text and windows.
function recorder(){
  const tris=new Map<string,number>(),texts:{str:string;x:number;y:number;d:number}[]=[],windows:number[][]=[]
  const add=(batch:string,n:number)=>tris.set(batch,(tris.get(batch)??0)+n)
  const face=(a:Point,b:Point)=>{
    const length=Math.hypot(b[0]-a[0],b[1]-a[1])
    return {x:a[0],z:a[1],u:(b[0]-a[0])/length,v:(b[1]-a[1])/length,length,batches:{stucco:'stucco',plain:'plain',flag:{vertex(){},quad:()=>add('flag',2)}},
      panel:(...args:unknown[])=>add(String(args[6]??'plain'),2),box:()=>add('plain',10),poly:()=>add('plain',2),
      pane:(...a:number[])=>{add('glass',2);windows.push(a)},roomWindow:(...a:number[])=>{add('glass',2);windows.push(a)},
      text:(str:string,x:number,y:number,_h:number,d:number)=>{add('sign',2*str.replace(/ /g,'').length);texts.push({str,x,y,d})}
    } as unknown as Face
  }
  return {tris,texts,windows,face}
}
const ring=school.p.slice().reverse()
const draw=(lod:0|1|2,ground=75)=>{
  const r=recorder(),top=ground+3*4+.66
  assert.ok(gymnasiumBuilding(r.face,school,ring,ground-1.2,top,()=>ground,lod))
  return {...r,top,total:[...r.tris.values()].reduce((a,b)=>a+b,0)}
}

test('Gymnasium №50 stands on the mapped block at Б. Хмельницького, 22 by проспект Металургів',()=>{
  const corners=school.p.map(local)
  assert.equal(corners.filter(([,o])=>Math.abs(o)<.05).length,2)
  assert.equal(corners.filter(([,o])=>Math.abs(o+depth)<.05).length,2)
  assert.ok(corners.some(([s])=>Math.abs(s-length)<.06))
  const [x,z]=at(middle,-depth/2),lat=47.85-z/111180,lon=35.11+x/74800
  // Wikimapia 5983845 places the school at 47.85624 N, 35.10026 E.
  assert.ok(Math.hypot((lat-47.85624)*111180,(lon-35.10026)*74800)<25)
  const style=buildingStyle(school)
  assert.equal(style.levels,3)
  assert.equal(style.rise,4)
  assert.equal(schools.get(gymnasiumId),gymnasiumNumber)
  assert.ok(civicLabels(city).some(([,label])=>label==='№50'))
  assert.equal(gymnasiumBuilding(recorder().face,city.buildings[0],city.buildings[0].p,0,10,()=>0,0),false)
})

test('the portal carries the readable 2011 blue board, not a generic school sign',()=>{
  const {texts}=draw(0)
  assert.deepEqual(texts.map(t=>t.str),plaque)
  assert.ok(texts.some(t=>t.str.includes('№50'))&&texts.some(t=>t.str.includes('ФРАНЦУЗЬКОЇ')))
  // Centred on the portal head at 3.3-4.2 m, standing proud of the piers.
  const xs=new Set(texts.map(t=>t.x.toFixed(2)))
  assert.equal(xs.size,1)
  for(const t of texts){
    assert.ok(t.y>75+3.3&&t.y<75+4.3)
    assert.ok(t.d>portal.out)
  }
  assert.equal(draw(1).texts.length,0)
  assert.equal(draw(2).texts.length,0)
})

test('three storeys of windows sit under the cornice on every LOD within a small budget',()=>{
  const budget=[11000,1600,900]
  for(const lod of [0,1,2] as const){
    const {windows,top,total,tris}=draw(lod)
    assert.ok(total<budget[lod],`lod ${lod}: ${total} triangles`)
    // Only the shared facade batches; no per-building materials.
    assert.ok([...tris.keys()].every(k=>['stucco','plain','glass','sign','flag'].includes(k)))
    const rows=new Set(windows.filter(([,,w])=>w>1).map(([,y])=>Math.round(y-75)))
    assert.ok(rows.size>=3)
    assert.ok(windows.every(([,y,,h])=>y+h<top-1))
  }
})

test('the street fence, gates, risalits and portal piers block, the walk to the door stays open',()=>{
  const hit=(s:number,o:number)=>blocked(...at(s,o),.32)
  for(const s of [-20,10,30,70,95])assert.ok(hit(s,campus.street),String(s))
  for(const o of [10,-10,-40])assert.ok(hit(campus.east,o)&&hit(campus.west,o),String(o))
  assert.ok(!hit(entryGate.s,campus.street))
  assert.ok(!hit(campus.east,serviceGate.o))
  assert.ok(hit(middle+5,centre.out-.3)&&hit(5,.6))
  for(const k of [-1,1])assert.ok(hit(middle+k*(portal.width/2+.12),centre.out+.6))
  for(let o=campus.street+2;o>portal.out+.3;o-=.25)assert.ok(!hit(middle,o),String(o))
  assert.ok(!hit(20,.7))
})

test('asphalt yard and gate walk, trees on the grounds clear of fence and walls',()=>{
  const world=new World(city)
  assert.ok(paved(...at(50,-30))&&paved(...at(middle,15))&&paved(...at(middle,4)))
  assert.ok(!paved(...at(20,10))&&!paved(...at(70,15)))
  assert.ok(!world.wall(...at(middle,portal.out+1),.32))
  assert.ok(world.wall(...at(20,-6),.32))
  for(const [x,z] of schoolTrees){
    const [s,o]=local([x,z])
    assert.ok(s>campus.west+2&&s<campus.east-2&&o<campus.street-2&&o>campus.back+2)
    assert.ok(!world.wall(x,z,1.5))
    assert.ok(Math.abs(s-middle)>3||o<0)
  }
})

test('the fence is one instanced draw of posts, rails and bars on the campus line',()=>{
  const bins=new Map<string,number>(),points:Point[]=[]
  const site={put:(x:number,_y:number,z:number,_sx:number,_sy:number,_sz:number,_tint:number,geo?:object,m?:object)=>{
    const k=String(geo??'box')+'|'+String(m??'mat')
    bins.set(k,(bins.get(k)??0)+1)
    points.push([x,z])
  }} as unknown as Site
  gymnasiumFence({height:()=>75} as unknown as World,site)
  assert.equal(bins.size,1)
  const count=[...bins.values()][0]
  const run=fenceRuns().reduce((sum,[a,b])=>sum+Math.hypot(b[0]-a[0],b[1]-a[1]),0)
  assert.ok(run>250&&run<280,String(run))
  assert.ok(count>run*6&&count<run*10,String(count))
  for(const p of points){
    const [s,o]=local(p)
    assert.ok(s>campus.west-.1&&s<campus.east+.1&&o<campus.street+.1&&o>campus.back-.1)
  }
})
