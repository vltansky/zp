import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {beds,pavedAtPoliak} from '../src/aprilPlan.ts'
import {World,distance,inside,isDrive,nearest} from '../src/geography.ts'
import {givers} from '../src/games/givers.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {loadsAtOnce} from '../src/launchPolicy.ts'
import {outward,ringAt,rings,spot,step} from '../src/portal/plan.ts'
import {readArrival,safeUrl,throughPortal,travelUrl,wayBack} from '../src/portal/protocol.ts'
import type {City} from '../src/types.ts'

const read=(file:string)=>JSON.parse(readFileSync('data/'+file+'.json','utf8'))
const world=new World({...read('city'),details:read('details'),signals:read('signals'),trees:read('trees')} as City)
const obstacle=buildLandmarkObstacles(world.city)
const solid=(x:number,z:number,r=.34)=>world.wall(x,z,r)||!!obstacle(x,z,r,world.ground(x,z))
const towns=[{name:'Warsaw',url:'https://warsaw.example',image:'w'},{name:'Vienna',url:'https://vienna.example/walk/',image:'v'}]

test('the rings stand on level paving, clear of roads, lawns and people with tasks',()=>{
  const heights:number[]=[]
  for(let s=-5.6;s<=5.6;s+=.4)for(let t=-1;t<=1;t+=.5){
    const [x,z]=spot(s,t)
    assert.ok(pavedAtPoliak(x,z)&&!beds.some(b=>inside(x,z,b)),`${s},${t}`)
    assert.ok(!world.wall(x,z,.3))
    for(const e of world.near(x,z).edges)if(isDrive(e.r))assert.ok(distance([x,z],nearest(x,z,e.a,e.b))-e.r.w/2>5,`road ${e.r.id}`)
    heights.push(world.ground(x,z))
  }
  assert.ok(Math.max(...heights)-Math.min(...heights)<.1)
  for(const g of givers)assert.ok(ringAt(...g.p)<0&&distance(g.p,spot(0,0))>12)
})

test('a ring is solid, and a visitor steps out beside it onto open ground',()=>{
  for(const [i,s] of rings.entries()){
    assert.ok(solid(...spot(s,0))&&solid(...spot(s+1.5,0)))
    const [x,z]=spot(s,step)
    assert.equal(ringAt(x,z),i)
    for(let d=0;d<=4;d+=.25)assert.ok(!solid(x+Math.sin(outward)*d,z-Math.cos(outward)*d),`${i} at ${d}`)
    assert.equal(ringAt(...spot(s,-1.5)),-1)
  }
  // Between each ring and the board there is room to walk through.
  for(const s of [-1.15,1.15])for(let t=-2;t<=2;t+=.25)assert.ok(!solid(...spot(s,t),.3),`gap ${s},${t}`)
})

test('only web pages can be linked, and nothing personal is sent',()=>{
  for(const bad of ['javascript:alert(1)','http://town.example','data:text/html,x','https://user:pw@town.example','',undefined,'//x'])assert.equal(safeUrl(bad),undefined)
  assert.ok(safeUrl('http://localhost:5173/'))
  const url=new URL(travelUrl('https://town.example/play?day=1',{name:'Zaporizhzhia',url:'https://www.vltansky.com/zp/'})!)
  assert.deepEqual([...url.searchParams],[['day','1'],['portal','1'],['from','https://www.vltansky.com/zp/'],['name','Zaporizhzhia']])
})

test('the way back trusts our own list, never the name in the link',()=>{
  const from=(url:string)=>wayBack(readArrival('?portal=1&name=Vienna&from='+encodeURIComponent(url)),towns)
  assert.deepEqual(from('https://vienna.example/walk/index.html?x=1'),{listed:1,town:{name:'Vienna',url:'https://vienna.example/walk/index.html?x=1',image:'v'}})
  assert.deepEqual(from('https://other.example/a'),{listed:-1,town:{name:'other.example',url:'https://other.example/a'}})
  assert.equal(from('https://vienna.example.evil.example/walk/')!.listed,-1)
  assert.equal(from('javascript:alert(1)'),undefined)
  assert.equal(readArrival('?from=https://other.example'),undefined)
})

test('a visitor goes straight in, a robot with the same link does not',()=>{
  const visit={search:'?portal=1',hash:'',returning:false,webdriver:false,agent:'Mozilla/5.0 Chrome/143'}
  assert.ok(throughPortal(visit.search)&&loadsAtOnce(visit))
  assert.ok(!loadsAtOnce({...visit,agent:'Googlebot/2.1'}))
})
