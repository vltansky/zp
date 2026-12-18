import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World,distance,nearest,inside} from '../src/geography.ts'
import {shopfronts} from '../src/storefronts.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)

test('Storefronts use mapped names once per building and respect non-commercial landmarks',()=>{
  let poiCount=0
  const protectedIds=new Set(world.city.places.map(place=>place.way))
  for(const b of city.buildings){
    const signs=shopfronts.get(b)
    if(!signs)continue
    assert.ok(!protectedIds.has(b.id))
    const names=new Set<string>()
    for(const [p,list] of signs){
      assert.ok(b.p.includes(p))
      for(const shop of list){
        assert.ok(!names.has(shop.name))
        names.add(shop.name)
        assert.equal(shop.name,shop.source.name)
        for(const other of list)if(shop!==other){
          assert.ok(Math.abs(shop.center-other.center)>=(shop.width+other.width)/2)
        }
        if('id' in shop.source){
          assert.equal(b.id,shop.source.id)
        }else{
          const q=shop.source.p
          const nearestWall=Math.min(...b.p.map((a,i)=>distance(q,nearest(...q,a,b.p[(i+1)%b.p.length]))))
          assert.ok(nearestWall<=(inside(...q,b.p)?8.75:.45))
          poiCount++
        }
      }
    }
  }
  assert.ok(poiCount>500)
})

test('named retail footprints keep one entrance even without a shop tag',()=>{
  const named=city.buildings.filter(b=>b.type==='retail'&&b.name&&!b.shop)
  assert.equal(named.length,16)
  for(const b of named){
    const fronts=shopfronts.get(b)
    const signs=[...fronts?.values()??[]].flat()
    if(b.id===99009369){
      assert.equal(signs.length,0,'clipped western corner')
      continue
    }
    assert.equal(signs.length,1,String(b.name))
    if(b.id===413658746)assert.ok('node' in signs[0].source)
    else assert.equal(signs[0].source,b)
    if(b.id===162939766)assert.ok(fronts?.has(b.p[3]),'face the forecourt')
  }
})

test('shopping centres face their photographed approaches instead of the nearest service lane',()=>{
  for(const [id,start] of [[162939766,3],[199519495,1],[300598215,2],[112577418,2],[785827982,1]]){
    const b=city.buildings.find(b=>b.id===id)!
    const main=shopfronts.get(b)?.get(b.p[start])?.filter(s=>s.source===b)
    assert.equal(main?.length,1,b.name)
    if(id===112577418)assert.ok(Math.abs(main[0].center-distance(b.p[start],b.entrances![0]))<.1)
  }
})
