import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {signSites} from '../src/crossingSigns.ts'
import {crossing,inCrossing} from '../src/crossings.ts'
import {World,distance,isDrive,nearest} from '../src/geography.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const nodes=city.items.filter(i=>i.type==='crossing')

test('city retains explicit negatives even at signalized crossings',()=>{
  assert.equal(nodes.length,1007)
  assert.equal(nodes.filter(i=>i.crossing==='unmarked'||i.markings==='no').length,26)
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
  assert.equal([...footprints].filter(c=>c.paint==='dashes').length,1)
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
