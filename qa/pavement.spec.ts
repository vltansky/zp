import {surveyWorld} from './surveyWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {nearest,type Edge} from '../src/geography.ts'
import {crossingCut,pavement,onPaving,curbSides,stripAt,walkWidth} from '../src/pavement.ts'
import type {Road} from '../src/types.ts'

const {city,world:w}=surveyWorld
const edge=(id:number)=>[...w.cells.values()].flatMap(cell=>cell.edges).find(e=>e.r.id===id)!
const path=(r:Partial<Road>):Road=>({id:1,type:'footway',p:[[0,0],[10,0]],w:1.8,...r})

test('independent OSM sidewalk geometry supersedes the parallel generated margin on that side only',()=>{
  const walk=path({footway:'sidewalk'})
  const street=path({id:2,type:'residential',p:[[0,8],[10,8]],w:6})
  const segment=(r:Road):Edge=>({a:r.p[0],b:r.p[1],len:10,total:10,start:0,r})
  const e=segment(street)
  assert.deepEqual(curbSides(e,[5,8],[e,segment(walk)]),[false,true])
  assert.deepEqual(curbSides(e,[5,8],[e,segment({...walk,footway:'crossing'})]),[true,true])
  assert.deepEqual(curbSides(e,[5,8],[e,segment({...walk,bridge:true})]),[true,true])
  assert.deepEqual(curbSides({...e,r:{...street,sidewalk:'left'}},[5,8],[e]),[true,false])
  assert.deepEqual(curbSides({...e,r:{...street,sidewalk:'no'}},[5,8],[e]),[false,false])
})

test('explicit widths and manual footways survive the map pass',()=>{
  assert.equal(walkWidth(path({footway:'crossing',widthTagged:true,w:5}),true),5)
  assert.equal(walkWidth(path({}),true),1.8)
  assert.equal(walkWidth(path({footway:'crossing'}),false),2.7)
  const shops=edge(163458171)
  const strip=stripAt(w,shops,[207,-344.81])
  assert.ok(strip.avenue)
  assert.ok(strip.width>4)
  assert.ok(strip.frontage>6.8)
  const neighbour=stripAt(w,shops,[241,-316])
  assert.equal(neighbour.left,strip.left)
  assert.ok(walkWidth(path({footway:'sidewalk'}),true)<strip.width)
  const tags=city.roads.filter(r=>r.footway)
  assert.equal(tags.filter(r=>r.footway==='crossing').length,415)
  assert.equal(tags.filter(r=>r.footway==='sidewalk').length,387)
})

test('curb cuts use the crossing ribbon, never a bridge or an ordinary sidewalk',()=>{
  const r=path({footway:'crossing'})
  const e={a:r.p[0],b:r.p[1],len:10,total:10,start:0,r}
  assert.ok(crossingCut([e],4,1.3))
  assert.ok(!crossingCut([e],4,3))
  assert.ok(!crossingCut([{...e,r:{...r,bridge:true}}],4,0))
  assert.ok(!crossingCut([{...e,r:{...r,footway:'sidewalk'}}],4,0))
})

test('shop access is clear of tufts and tile neighbours share the same edge strips',()=>{
  const cell=w.near(207,-344.81)
  const plan=pavement(w,cell)
  assert.ok(onPaving(plan.walks,205,-342))
  assert.ok(plan.verges.length)
  const other=pavement(w,w.at(cell.i+1,cell.j))
  assert.ok(other.walks.some(b=>plan.walks.includes(b)))
})

test('the two Sobornyi carriageways leave a median instead of two inferred footways',()=>{
  const cell=w.near(576,-54)
  const e=cell.edges.find(e=>e.r.id===213514944&&e.a[0]===532.28)!
  const p:[number,number]=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2]
  assert.deepEqual(curbSides(e,p,cell.edges),[false,false])
  assert.deepEqual(curbSides({...e,r:{...e.r,sidewalk:'left'}},p,cell.edges),[true,false])
  assert.deepEqual(curbSides(e,p,[e]),[true,true])
})

test('a mapped sidewalk retains its walking width outside the estimated vehicle lanes',()=>{
  const e=w.near(6627.79,2468.29).edges.find(e=>e.r.id===1011547032)!
  const {gap,width,side,left,right}=stripAt(w,e,nearest(6627.79,2468.29,e.a,e.b))
  assert.equal(side,-1)
  assert.ok(gap<0&&gap>-.52)
  assert.ok(right+gap>=width-.001)
  assert.ok(left<=width/2)
})

test('Tbiliska garden approach widens on land without repainting the bridge or overriding measurements',()=>{
  const r=edge(57035327).r
  assert.ok(walkWidth(r,false)>=5)
  assert.equal(walkWidth({...r,widthTagged:true,w:2.7},false),2.7)
  assert.equal(walkWidth({...r,bridge:true},false),r.w)
  assert.ok(onPaving(pavement(w,w.near(-684,1187)).walks,-684,1187))
})

test('a continuous mapped footway on Shevchenko replaces the inferred strip only on its bank',()=>{
  const p:[number,number]=[332.86,97]
  const c=w.near(...p)
  const road=c.edges.find(e=>e.r.id===164433941&&e.a[0]===309.59)!
  const walk=c.edges.find(e=>e.r.id===1442414653)!
  const mid=nearest(...p,road.a,road.b)
  const [left,right]=curbSides(road,mid,[road,walk])
  assert.deepEqual([left,right],[true,false])
  assert.ok(!onPaving(pavement(w,c).margins,...p))
})

test('inferred shoulders survive a short access spur, wide separation, crossings and explicit sidewalks',()=>{
  const make=(r:Road):Edge=>{
    const [a,b]=r.p,len=Math.hypot(b[0]-a[0],b[1]-a[1])
    return {a,b,r,len,start:0,total:len}
  }
  const road=make(path({id:2,type:'residential',p:[[0,0],[80,0]],w:6}))
  const parallel=path({p:[[8,-6],[60,-6]]})
  const sides=(r:Road,e=road)=>curbSides(e,[30,0],[e,make(r)])
  assert.deepEqual(sides(parallel),[false,true])
  assert.deepEqual(sides({...parallel,p:[[60,6],[8,6]]}),[true,false])
  for(const changes of [{bridge:true},{footway:'crossing'},{type:'path'},{p:[[25,-6],[35,-6]]},
    {p:[[8,-10],[60,-10]]},{p:[[8,-2],[60,-2]]},{p:[[30,-15],[30,10]]}] as Partial<Road>[]){
    assert.deepEqual(sides({...parallel,...changes}),[true,true])
  }
  assert.deepEqual(sides(parallel,{...road,r:{...road.r,sidewalk:'both'}}),[true,true])
  assert.deepEqual(curbSides(road,[75,0],[road,make(parallel)]),[true,true])
})

test('a grass divider can be wider than 7 m on a dual three-lane avenue without two inferred pavements',()=>{
  const axis=(id:number,z:number,reverse=false):Edge=>{
    const a:[number,number]=[reverse?80:0,z],b:[number,number]=[reverse?0:80,z]
    return {a,b,r:path({id,type:'primary',name:'Avenue',oneway:true,w:10.05,p:[a,b]}),len:80,start:0,total:80}
  }
  const e=axis(1,0),o=axis(2,-19,true)
  assert.deepEqual(curbSides(e,[40,0],[e,o]),[false,true])
  assert.deepEqual(curbSides(o,[40,-19],[e,o]),[false,true])
  assert.deepEqual(curbSides(e,[40,0],[e,o],'impact'),[true,true])
  assert.deepEqual(curbSides({...e,r:{...e.r,sidewalk:'both'}},[40,0],[e,o]),[true,true])
  for(const other of [axis(2,-19),axis(2,-25,true),{...o,r:{...o.r,name:'Another'}},
    {...o,r:{...o.r,bridge:true}},{...o,r:{...o.r,w:6.7}}]){
    assert.deepEqual(curbSides(e,[40,0],[e,other]),[true,true])
  }
})
