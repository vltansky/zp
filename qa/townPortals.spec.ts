import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance,inside,isDrive,nearest} from '../src/geography.ts'
import {givers} from '../src/games/givers.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {loadsAtOnce} from '../src/launchPolicy.ts'
import {outward,ringAt,rings,spot,step} from '../src/portal/plan.ts'
import {readArrival,safeUrl,throughPortal,travelUrl,wayBack} from '../src/portal/protocol.ts'
import {surveyWith} from './surveyWith.ts'

const world=surveyWith('details','signals','trees').world
const obstacle=buildLandmarkObstacles(world.city)
const solid=(x:number,z:number,r=.34)=>world.wall(x,z,r)||!!obstacle(x,z,r,world.ground(x,z))
const square=world.city.areas.find(a=>a.type==='pedestrian'&&inside(5746,6098,a.p))!
const towns=[{name:'Warsaw',url:'https://warsaw.example',image:'w'},{name:'Vienna',url:'https://vienna.example/walk/',image:'v'}]

test('the rings stand on level paving, clear of roads, footways, stops and people with tasks',()=>{
  const heights:number[]=[]
  for(let s=-12.4;s<=5.6;s+=.4)for(let t=-1;t<=1;t+=.5){
    const [x,z]=spot(s,t)
    assert.ok(inside(x,z,square.p),`${s},${t}`)
    assert.ok(!world.wall(x,z,.3))
    for(const e of world.near(x,z).edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))-e.r.w/2>(isDrive(e.r)?5:2),`road ${e.r.id}`)
    heights.push(world.ground(x,z))
  }
  assert.ok(Math.max(...heights)-Math.min(...heights)<.1)
  for(const i of world.city.items)if(i.type==='bus_stop')assert.ok(distance(i.p,spot(rings[2],0))>10)
  for(const g of givers)assert.ok(ringAt(...g.p)<0&&distance(g.p,spot(-3.4,0))>12)
})

test('the way from the square to the station doors stays open',()=>{
  // The broad stairs are 21 m wide and centred on wall 21 of the station.
  const front=world.city.buildings.find(b=>b.id===156580012)!.p,[a,b]=[front[21],front[22]]
  const length=distance(a,b),u=(a[0]-b[0])/length,v=(a[1]-b[1])/length,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
  for(let s=-11.9;s<=5.2;s+=.1){
    const [px,pz]=spot(s,0),along=(px-x)*u+(pz-z)*v
    assert.ok(Math.abs(along)>10.5,`${s}`)
  }
})

test('nothing is left on Poliak square',()=>{
  for(let x=140;x<=174;x+=.5)for(let z=-458;z<=-424;z+=.5)assert.equal(ringAt(x,z),-1)
  const old=(s:number,t:number)=>[157+s*Math.cos(-.86)+t*Math.sin(-.86),-441-s*Math.sin(-.86)+t*Math.cos(-.86)] as const
  for(let s=-12;s<=5.5;s+=.25)for(const t of [-.5,0,.35])assert.ok(!obstacle(...old(s,t),.34,world.ground(...old(s,t))),`${s},${t}`)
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
  assert.deepEqual([...url.searchParams],[['day','1'],['portal','1'],['from','https://www.vltansky.com/zp/'],['name','Zaporizhzhia'],['utm_source','zp']])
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
