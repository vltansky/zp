import {surveyWith} from './surveyWith.ts'
import {footPaths} from '../src/footPaths.ts'
import {kerbRun} from '../src/kerbRun.ts'
import {crossingCut} from '../src/pavement.ts'
import {railCrossingCut} from '../src/railCrossings.ts'
import {surveyWorld} from './surveyWorld.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {signSites} from '../src/crossingSigns.ts'
import {crossing,inCrossing} from '../src/crossings.ts'
import {distance,isDrive,nearest,type Edge} from '../src/geography.ts'

const {city,world}=surveyWorld
const nodes=city.items.filter(i=>i.type==='crossing')

test('city retains explicit negatives even at signalized crossings',()=>{
  // The two walks meet inside the market without a zebra (#352).
  assert.equal(nodes.length,1314)
  assert.equal(nodes.filter(i=>i.crossing==='unmarked'||i.markings==='no').length,48)
  assert.ok(nodes.some(i=>i.crossing==='traffic_signals'&&i.markings==='no'))
  assert.equal(nodes.filter(i=>i.markings==='dashes').length,1)
})
test('the same Sobornyi crossing spans the 256 m page seam',()=>{
  const left=world.near(255,-342).crossings.find(c=>c.id===3828364178)
  assert.ok(left)
  assert.equal(left.paint,'zebra')
  assert.ok(world.near(257,-342).crossings.includes(left))
})
test('unmarked crossings reserve walking space but receive no paint or signs',()=>{
  const footprints=new Set([...world.cells.values()].flatMap(c=>c.crossings))
  assert.equal([...footprints].filter(c=>c.paint==='dashes').length,2) // OSM + Diahonalna photo
  for(const node of nodes.filter(i=>i.markings==='no'||i.crossing==='unmarked')){
    const c=world.near(...node.p).crossings.find(c=>c.id===node.node)
    assert.ok(c)
    assert.equal(c.paint,'none')
    assert.equal(c.signs,false)
  }
})

test('signs stay outside live lanes, buildings and the walking corridor, one owner per post',()=>{
  const posts=new Set<string>()
  for(const cell of world.cells.values()){
    for(const {x,z} of signSites(cell,world)){
      assert.equal(world.near(x,z),cell)
      assert.equal(world.wall(x,z,.45),false)
      assert.ok(!cell.edges.some(e=>isDrive(e.r)&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+.45))
      assert.ok(!cell.crossings.some(c=>inCrossing(c,x,z,.15)))
      const key=x+','+z
      assert.ok(!posts.has(key));posts.add(key)
    }
  }
  assert.ok(posts.size>100)
  assert.ok(signSites(world.near(86,-448),world).some(s=>s.id===13235004856))
})

test('a narrow service lane gets no speculative zebra and explicit markings override that fallback',()=>{
  const local=world.near(-20,-220).crossings.find(c=>c.id===13313067015)
  assert.ok(local)
  assert.equal(local.paint,'none')
  assert.ok(inCrossing(local,...local.center,0))
  const road=world.street(...local.center,false,true).edge!
  const mapped=crossing({type:'crossing',p:local.center,markings:'yes'},local.center,road,[])
  assert.equal(mapped.paint,'zebra')
  assert.equal(mapped.skew,0)
})

test('12 April follows its mapped footpath and one-way approaches have no reverse post',()=>{
  const c=world.near(86,-448).crossings.find(c=>c.id===13235004856)!
  assert.ok(c.skew<-.13&&c.skew>-.16)
  assert.equal(inCrossing(c,...c.center,0),true)
  assert.equal(inCrossing(c,c.center[0]+5*c.dx,c.center[1]+5*c.dz,.3),false)
  const avenue=world.near(84,-465)
  assert.equal(avenue.crossings.find(c=>c.id===13432089272)?.oneway,true)
  assert.equal(signSites(avenue,world).filter(s=>s.id===13432089272).length,1)
})

test('wide paired crossings at city hall repeat the sign on the island facing the same traffic',()=>{
  const cell=world.near(576,-54)
  const pair=signSites(cell,world).filter(s=>s.id===3828364182)
  assert.equal(pair.length,2)
  assert.equal(pair[0].yaw,pair[1].yaw)
  assert.ok(Math.hypot(pair[1].x-pair[0].x,pair[1].z-pair[0].z)>11)
})

test('steep zebras follow the mapped path at every surveyed kerb regardless of edge order',()=>{
  const surveyed=new Map([[10196394985,1114818794],[13235004848,1442414630],
    [8274964637,890252881],[13239089604,1442830745],[14040174082,155025201]])
  const steep=new Set<number>()
  for(const cell of world.cells.values())for(const c of cell.crossings)
    if(1/Math.hypot(1,c.skew)<.83)steep.add(c.id!)
  assert.deepEqual(steep,new Set(surveyed.keys()))
  // Include the opposite carriageway with its existing gentler angle.
  surveyed.set(14040174084,155025201)
  for(const [id,way] of surveyed){
    const node=nodes.find(o=>o.node===id)!
    const {edge,q,cell}=world.street(...node.p,false,true)
    const c=cell.crossings.find(o=>o.id===id)!
    assert.equal(c.paint,'zebra')
    assert.equal(c.skew,crossing(node,q,edge!,[...cell.edges].reverse()).skew)
    const path=city.roads.find(r=>r.id===way)!
    for(const sign of [-1,1]){
      const side=sign*c.half
      const x=q[0]+side*(c.dx*c.skew-c.dz),z=q[1]+side*(c.dz*c.skew+c.dx)
      // On Karpenka-Karoho the mapped path stops at the road centre.
      if(id===14040174082&&sign===1)continue
      assert.ok(path.p.slice(1).some((b,i)=>distance([x,z],nearest(x,z,path.p[i],b))<.5),String(id))
    }
  }
})

test('oblique footways need a full crossing or an opposing carriageway, never a sidewalk',()=>{
  const node=nodes.find(o=>o.node===14040174082)!
  const {edge,q,cell}=world.street(...node.p,false,true)
  const path=cell.edges.find(e=>e.r.id===155025201&&distance(node.p,nearest(...node.p,e.a,e.b))<.1)!
  const other=cell.edges.filter(e=>e.r.id===1006421135)
  assert.equal(crossing(node,q,edge!,[path]).skew,0)
  assert.equal(crossing(node,q,edge!,[...other,{...path,r:{...path.r,footway:'sidewalk'}}]).skew,0)
  assert.equal(crossing(node,q,edge!,[{...path,r:{...path.r,footway:'crossing'}}]).skew,0)
  assert.equal(crossing({...node,markings:'no'},q,edge!,cell.edges).skew,0)
  for(const id of [7448081412,13261810572,13235004826]){
    const n=nodes.find(o=>o.node===id)!
    assert.equal(world.near(...n.p).crossings.find(c=>c.id===id)?.skew,0)
  }
})

function diagonalFixture(){
  const road:Edge={a:[-10,0],b:[10,0],start:0,len:20,total:20,
    r:{id:1,type:'residential',p:[[-10,0],[10,0]],w:7}}
  function walk(id:number,slope:number,from:number,to:number,offset=0):Edge{
    const a:Edge['a']=[from*slope+offset,from],b:Edge['b']=[to*slope+offset,to]
    const len=distance(a,b)
    return {a,b,start:0,len,total:len,r:{id,type:'footway',footway:'crossing',p:[a,b],w:1.8}}
  }
  function skew(edges:Edge[]){
    return crossing({type:'crossing',p:[0,0]},[0,0],road,edges).skew
  }
  return {walk,skew}
}

test('conflicting full crossings and duplicated halves remain square in either order',()=>{
  const {walk,skew}=diagonalFixture()
  const first=walk(2,.9,-5,5),second=walk(3,1,-5,5)
  const left=walk(2,.9,-5,0),right=walk(2,.9,0,5)
  for(const edges of [[first],[second],[left,right]])assert.ok(skew(edges)>.8)
  for(const edges of [[first,second],[left,walk(3,.9,0,5)],
    [left,walk(2,1,-5,0),right],[left,right,walk(2,1,0,5)]]){
    assert.equal(skew(edges),0)
    assert.equal(skew([...edges].reverse()),0)
  }
})

test('half-metre kerb tolerance includes the measured path offset from the road centre',()=>{
  const {walk,skew}=diagonalFixture()
  // The angular mismatch costs .49 m at each kerb. A .14 m shift can
  // push the total over .5 m at either end even though the node is close.
  for(const [a,b] of [[0,0],[.14,0],[0,.14],[-.14,-.14]]){
    const edges=[walk(2,.68,-5,0,a),walk(2,.96,0,5,b)]
    for(const order of [edges,[...edges].reverse()]){
      if(a>0||b>0)assert.equal(skew(order),0)
      else assert.ok(Math.abs(skew(order)-.82)<1e-9)
    }
  }
})

test('zebra posts leave the centre of long sidewalk runs clear without changing traffic direction',()=>{
  const {world:w}=surveyWith('details','signals','trees')
  let count=0,narrow=0,wide=0
  const adjusted=new Set<number>()
  for(const cell of w.cells.values())for(const {x,z,yaw,id} of signSites(cell,w)){
    count++
    const c=cell.crossings.find(k=>k.id===id)!
    const u=(x-c.center[0])*c.dx+(z-c.center[1])*c.dz
    const v=(z-c.center[1])*c.dx-(x-c.center[0])*c.dz
    const side=Math.sign(v),direction=c.oneway?1:side
    assert.ok((Math.sin(yaw)*c.dx+Math.cos(yaw)*c.dz)*direction<-.999)
    const setback=Math.abs(v)-c.half
    if(Math.abs(setback-.95)<.001)continue
    adjusted.add(id!)
    // The original post was 95 cm off the road. Compare against the
    // actual pedestrian graph rather than the sign placement predicate.
    const d=side*(setback-.95)
    const before:[number,number]=[x+d*c.dz,z-d*c.dx]
    assert.ok(Math.abs(u-side*(c.half+.95)*c.skew+direction*2.55)<.001)
    assert.equal(w.near(...before),cell)
    const paths=footPaths(w,[x,z],2)
    const path=paths.find(e=>e.source==='verge'&&distance(before,nearest(...before,e.a,e.b))<.32+.085)!
    assert.ok(path)
    if(path.r.w===1.625)narrow++
    else wide++
    const gap=distance([x,z],nearest(x,z,path.a,path.b))
    assert.ok(gap+.085<path.r.w/2&&gap+path.r.w/2-.085>1.3)
    assert.ok(paths.every(e=>distance([x,z],nearest(x,z,e.a,e.b))>.5))
    const road=w.street(...c.center,false,true).edge!
    const {a,b}=kerbRun(road,side)
    const curb=nearest(x,z,a,b)
    assert.ok(distance([x,z],curb)>.53)
    for(const [u,v] of [[x,z],curb]){
      assert.ok(!cell.crossings.some(k=>inCrossing(k,u,v,.84)))
      assert.ok(!crossingCut(cell.edges,u,v)&&!railCrossingCut(cell,road.r,u,v))
    }
    assert.ok(cell.walks.every(o=>distance([x,z],o.to?nearest(x,z,o.p,o.to):o.p)>=1.5))
  }
  assert.deepEqual([count,narrow,wide,adjusted.size],[465,66,30,74])
})
