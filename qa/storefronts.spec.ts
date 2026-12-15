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
