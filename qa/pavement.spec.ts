import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,nearest,type Edge} from '../src/geography.ts'
import {crossingCut,pavement,onPaving,curbSides,stripAt,walkWidth} from '../src/pavement.ts'
import type {City,Road} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const w=new World(city)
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
  assert.equal(tags.filter(r=>r.footway==='crossing').length,281)
  assert.equal(tags.filter(r=>r.footway==='sidewalk').length,243)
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
