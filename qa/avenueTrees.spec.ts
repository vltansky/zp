import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,isDrive,key,nearest,size} from '../src/geography.ts'
import {avenueTrees,besideAvenue,nearAvenueTree,onAvenue} from '../src/avenueTrees.ts'
import {Species} from '../src/treeSurvey.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const w=new World(city)
const trees=[...avenueTrees.values()].flat()

test('every avenue stem has one owner, a free footprint and room beside its neighbours',()=>{
  for(const [owner,rows] of avenueTrees)for(const [x,z,h,d,species] of rows){
    const p:Point=[x,z],c=w.near(x,z)
    assert.equal(owner,key(Math.floor(x/size),Math.floor(z/size)))
    assert.ok(besideAvenue(c.edges,x,z),String(p))
    // The packed page of the city stores half-metre bins and five-bit heights.
    assert.ok((x*2)%1===.5||(x*2)%1===-.5)
    assert.ok(Number.isInteger(h)&&h>=4&&h<=31&&Number.isInteger(d)&&d>=3&&d<=10)
    assert.ok(Object.values(Species).includes(species as never)&&species!==Species.beech)
    assert.ok(!w.wall(x,z,.8)&&!w.wet(x,z),String(p))
    assert.ok(c.edges.every(e=>!isDrive(e.r)||distance(p,nearest(x,z,e.a,e.b))>e.r.w/2+.8),String(p))
    assert.ok(c.walks.every(o=>!o.to||distance(p,nearest(x,z,o.p,o.to))>=1.5),String(p))
  }
  for(const p of trees)for(const q of trees)assert.ok(p===q||Math.hypot(p[0]-q[0],p[1]-q[1])>=3.6)
})

// Read in the street views of August 2016, independently of the raster.
test('the avenue keeps its real gaps and the species of its blocks',()=>{
  const within=(x:number,z:number,r:number)=>trees.filter(t=>Math.hypot(t[0]-x,t[1]-z)<r)
  const share=(list:typeof trees,...species:number[])=>list.filter(t=>species.includes(t[4])).length/list.length
  // The start of the Dubovyi Hai side and the span above the ravine are open.
  assert.ok(!nearAvenueTree(2880,1800,25))
  const station=trees.filter(t=>t[0]< -1000&&t[0]-t[1]>330)
  assert.ok(station.length>=4&&share(station,Species.chestnut)>.7)
  const spruces=trees.filter(t=>t[0]>3450&&t[0]<3700&&t[4]===Species.fir)
  assert.ok(spruces.length>=6)
  const poplars=trees.filter(t=>t[0]>2260&&t[0]<2700&&t[4]===Species.poplar)
  assert.ok(poplars.length>=6&&poplars.every(t=>t[2]>=14))
  assert.ok(share(within(1650,600,260),Species.linden,Species.lindenAlt)>.6)
})

test('stems are not strung at a fixed interval',()=>{
  const gaps=trees.map(p=>Math.min(...trees.filter(q=>q!==p).map(q=>Math.hypot(p[0]-q[0],p[1]-q[1]))))
  const mean=gaps.reduce((s,v)=>s+v,0)/gaps.length
  assert.ok(Math.sqrt(gaps.reduce((s,v)=>s+(v-mean)**2,0)/gaps.length)>2)
  // Both sides together, per 100 m of the avenue: dense blocks and bare ones.
  const length=city.roads.filter(r=>onAvenue(r)&&r.oneway).reduce((s,r)=>s+r.p.slice(1).reduce((n,p,i)=>n+distance(p,r.p[i]),0),0)
  assert.ok(trees.length/length*100>4&&trees.length/length*100<12)
})
