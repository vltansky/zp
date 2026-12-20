import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {footPaths,sample} from '../src/footPaths.ts'
import {marketFronts,alleyBeds} from '../src/hardscape.ts'
import {walls,shopfronts} from '../src/storefronts.ts'
import {World,inArea,distance,inside,nearest} from '../src/geography.ts'
import {streetLimits} from '../src/streetPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const w=new World(city)
test('OSM paved polygons reach both city builds without replacing the original areas',()=>{
  const base:City=JSON.parse(readFileSync('data/city.json','utf8'))
  assert.deepEqual(city.areas.slice(0,base.areas.length),base.areas)
  const extra=city.areas.slice(base.areas.length)
  for(const [id,x,z] of [[36826488,1580,2014],[162826340,1386,2257],[163458163,1646,827],
    [36901581,315,-605],[839582851,2844,2061],[867503044,-2478,1898],[890133942,5400,2642]]){
    assert.ok(extra.some(a=>a.id===id&&inArea(x,z,a)),'missing paved area '+id)
  }
  assert.ok(extra.every(a=>a.type==='pedestrian'&&!base.areas.some(o=>o.id===a.id)))
})

test('the planted verge ends where a passenger walk joins the boulevard',()=>{
  const marks:Point[]=[[420,-221.3],[530,-85.6],[3776.7,2183.7],[2299,2326.6]]
  for(const p of marks)assert.ok(streetLimits(w.near(...p),w).onWalk(...p),'unconnected '+p)
})

test('Stalevariv keeps the 15 measured planting beds separate from the opposite row',()=>{
  const area=city.areas.find(a=>a.id===2180602)!
  assert.equal(area.surface,'paving_stones')
  assert.equal(area.holes?.length,15)
  const beds=alleyBeds(area)
  assert.equal(beds.length,30)
  assert.deepEqual(beds.slice(0,15),area.holes)
  const line=city.roads.find(r=>r.id===689067085)!.p
  for(const bed of beds)for(const p of bed){
    assert.ok(inside(...p,area.p))
    assert.ok(distance(p,nearest(...p,line[0],line[1]))>4.5)
  }
  const paths=footPaths(w,[1240,345],90).filter(e=>e.source==='promenade')
  assert.ok(paths.length>=2)
  for(const e of paths)for(let i=0;i<=e.len;i+=.4){
    const p=sample({edge:e,at:i,sign:1})
    assert.ok(inArea(...p,area)&&!w.wall(...p,.35))
    assert.ok(!beds.some(h=>inside(...p,h)))
  }
})

test('each promenade shop faces the pedestrian street and leaves the mapped entrances intact',()=>{
  const fronts=w.city.buildings.flatMap(b=>walls(b).flatMap(({a,end,length})=>{
    const shops=marketFronts(b.id,a,end)??[]
    if(!shops.length)return []
    // A dated tenant takes precedence over the promenade's illustrative row.
    const tenants=shopfronts.get(b)?.get(a)??[]
    assert.deepEqual(tenants.map(s=>s.name),b.id===112577452?['Диван']:[])
    for(const s of shops){
      assert.ok(s.center-s.width/2>=0&&s.center+s.width/2<length)
      for(const o of shops)if(s!==o)assert.ok(Math.abs(s.center-o.center)>(s.width+o.width)*.5)
    }
    return b.id
  }))
  assert.deepEqual(fronts.sort(),[112577396,112577434,112577452,112577461])
})
