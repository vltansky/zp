import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {distance,inside,nearest,World} from '../src/geography.ts'
import {shopPaving} from '../src/shopPaving.ts'
import {addSobornyiCourts,sobornyiCourts} from '../src/sobornyiCourts.ts'
import type {Point} from '../src/types.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const {city}=world

test('courtyard additions belong to existing houses and are indexed once',()=>{
  assert.equal(addSobornyiCourts(city),city)
  const ids=new Set<number>()
  for(const {building,paths=[],lots=[],paving=[]} of sobornyiCourts){
    assert.ok(city.buildings.some(b=>b.id===building),String(building))
    for(const p of [...paths,...paving,...lots.map(l=>l.p)]){
      const records=[...city.roads,...city.areas].filter(o=>o.p===p)
      assert.equal(records.length,1,String(building))
      const id=records[0].id!
      assert.ok(Number.isSafeInteger(id)&&id<0&&!ids.has(id))
      ids.add(id)
    }
  }
})

for(const {building,paths=[],lots=[],paving=[]} of sobornyiCourts){
  test('clear paths and off-road parking at '+building,()=>{
    for(const p of paths)for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i],len=distance(a,b),n=Math.ceil(len*4)
      const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
      for(let j=0;j<=n;j++)for(const t of [-.4,0,.4]){
        const x=a[0]+u*len*j/n-v*t,z=a[1]+v*len*j/n+u*t
        assert.ok(!world.wall(x,z,.32)&&!world.wet(x,z),`walk at ${x},${z}`)
        assert.ok(!world.near(x,z).covers.some(d=>d.kind==='playground'&&inside(x,z,d.p)))
      }
    }
    for(const p of [...paving,...lots.map(l=>l.p)])for(const [x,z] of p){
      assert.ok(!world.near(x,z).walls.some(b=>inside(x,z,b.p)),`corner at ${x},${z}`)
    }
    for(const {p,cars} of lots)for(const [x,z,yaw] of cars){
      assert.ok(world.near(x,z).parked.some(c=>c.x===x&&c.z===z),`missing car ${x},${z}`)
      for(const t of [-2.24,2.24])for(const s of [-.93,.93]){
        const q:Point=[x+t*Math.cos(yaw)+s*Math.sin(yaw),z-t*Math.sin(yaw)+s*Math.cos(yaw)]
        assert.ok(inside(...q,p),`outside lot ${x},${z} at ${q}`)
        const c=world.near(...q)
        assert.ok(!c.walks.some(d=>d.to&&distance(q,nearest(...q,d.p,d.to))<.85))
        assert.ok(!c.edges.some(e=>distance(q,nearest(...q,e.a,e.b))<e.r.w/2),`over road ${q}`)
      }
    }
  })
}

test('the new surfaces retain existing shop connections throughout the survey',()=>{
  const links=new Set<number>()
  for(const {building} of sobornyiCourts){
    const b=city.buildings.find(o=>o.id===building)!
    for(const {link} of shopPaving(world,b))if(link)links.add(link.source)
  }
  // Door sources from the map before the survey. In particular the rear
  // entrance at 58 must reach the lane between the two groups of cars.
  for(const source of [-10467381516,-3039869440,-3039869456,432499680,-27455181776,-27455181780,
    4281136550,-3897975424,-3897975432,-3897975436,-33796488720,-33796488724,-84349823616,9079561685,
    -8166149384,-8166149388,-8291636608,-8291636612,-8291636620])assert.ok(links.has(source),String(source))
})
