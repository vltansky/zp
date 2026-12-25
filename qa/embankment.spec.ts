import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,inArea,inside} from '../src/geography.ts'
import {hallId,onTerrace,planters,quayTrees,ship,shipPoint,square,terraceDeck,terracePoint,terraceTables,withEmbankment} from '../src/places/shore/plan.ts'
import type {City,Point} from '../src/types.ts'

const city=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()) as City
const world=new World(city)
const radius=.3

test('the ship «Весёлый Роджер» stands on land, clear of the pier approach',()=>{
  for(let s=0;s<=ship.length;s+=.8)for(const t of [-2.75,0,2.75]){
    const [x,z]=shipPoint(s,t)
    assert.ok(!world.wet(x,z),`hull at ${s},${t} is over water`)
    // The mapped approach from the square to the pier.
    assert.ok(distance([x,z],[-817,1382])>6)
  }
  // Mast feet found from two panoramas, within a metre.
  for(const [i,p] of ([[-821.1,1354.2],[-826.7,1359.7]] as Point[]).entries())
    assert.ok(distance(shipPoint(ship.masts[i],0),p)<1)
})

test('a visitor walks from the square to the pier, onto the terrace, but not through the hull',()=>{
  const free=(x:number,z:number)=>!world.wall(x,z,radius,undefined,true)
  for(const [a,b] of [[[-812,1350],[-805,1366]],[[-805,1366],[-817,1382]],[[-814.5,1379],[-819,1379.4]]] as [Point,Point][])
    for(let i=0;i<=20;i++){
      const x=a[0]+(b[0]-a[0])*i/20,z=a[1]+(b[1]-a[1])*i/20
      assert.ok(free(x,z),`blocked at ${x.toFixed(1)},${z.toFixed(1)}`)
    }
  for(const s of [.3,2,6,10,16])assert.ok(!free(...shipPoint(s,0)),`hull open at ${s}`)
  for(let a=5;a<23;a+=1){
    const [x,z]=terracePoint(a,4.2)
    assert.ok(onTerrace(x,z)&&free(x,z),`deck blocked at ${a}`)
    assert.ok(Math.abs(world.ground(x,z)-terraceDeck)<.01)
    assert.ok(!free(...terracePoint(a,.05)),`no rail at ${a}`)
  }
  for(const [x,z] of terraceTables)assert.ok(onTerrace(x,z)&&!free(x,z))
})

test('the square is paved without a carriageway and its furniture stands clear',()=>{
  const fountain=city.items.find(i=>i.type==='fountain'&&distance(i.p,[-806,1341])<3)!
  const built=world.city
  assert.ok(built.areas.some(a=>a.use==='forecourt'&&inArea(...fountain.p,a)))
  for(const id of [1436487783,1436487785])assert.equal(built.roads.find(r=>r.id===id)!.type,'footway')
  assert.equal(built.roads.find(r=>r.id===1436487784)!.type,'unclassified')
  for(const [x,z] of planters){
    assert.ok(!world.wet(x,z))
    assert.ok(!built.buildings.some(b=>inside(x,z,b.p)))
    assert.ok(!world.wall(x+1,z+1.1,radius)||!inside(x+1,z+1.1,square))
  }
})

test('kiosks taken away in June 2016 leave the walk and the new trees clear the carriageway',()=>{
  const near=(p:Point)=>p[0]>-700&&p[0]<-520&&p[1]>1400&&p[1]<1540
  assert.ok(city.details!.some(d=>d.kind==='kiosk'&&near(d.p[0])))
  assert.ok(!world.city.details!.some(d=>d.kind==='kiosk'&&near(d.p[0])))
  for(const [x,z,h] of quayTrees){
    assert.ok(h>=7&&!world.wet(x,z)&&!world.city.buildings.some(b=>inside(x,z,b.p)),`tree ${x},${z}`)
    assert.ok(world.near(x,z).edges.every(e=>e.r.type==='footway'||
      Math.hypot(...[0,1].map(k=>{
        const u=e.b[0]-e.a[0],v=e.b[1]-e.a[1],t=Math.max(0,Math.min(1,((x-e.a[0])*u+(z-e.a[1])*v)/(u*u+v*v)))
        return [x,z][k]-e.a[k]-t*[u,v][k]
      }))>e.r.w/2+.6),`tree in the road ${x},${z}`)
  }
})

test('a city without the restaurant passes through unchanged',()=>{
  const other={...JSON.parse(readFileSync('data/city.json','utf8')),buildings:[]} as City
  assert.equal(withEmbankment(other),other)
  assert.ok(world.city.buildings.some(b=>b.id===hallId))
})
