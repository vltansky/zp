import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildingStyle} from '../src/buildingStyle.ts'
import {buildingTenant} from '../src/eraShops.ts'
import {inside} from '../src/geography.ts'
import {withKichkasStop} from '../src/places/scenery/kichkasStop.ts'
import {shopfronts} from '../src/storefronts.ts'
import type {Point} from '../src/types.ts'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'

const {world,city}=packedWorld

test('the four stop kiosks replace only the unlevelled bakery and food outlines beside the promenade',()=>{
  const raw=city.buildings.filter(b=>{
    const [x,z]=b.p[0]
    return x>2860&&x<2930&&z> -4990&&z< -4950&&(b.shop==='bakery'||['fast_food','cafe'].includes(b.amenity??''))
  })
  const ids=raw.map(b=>b.id)
  assert.deepEqual(ids.sort(),[1430908333,878954818,878954819,878954820])
  const patched=withKichkasStop(city)
  assert.equal(withKichkasStop(patched),patched)
  assert.deepEqual(patched.buildings.filter((b,i)=>b!==city.buildings[i]).map(b=>b.id).sort(),[-9430357520,...ids])
  for(const b of world.city.buildings.filter(b=>ids.includes(b.id))){
    assert.equal(buildingStyle(b).levels,1)
    assert.equal(b.type,'retail')
    assert.ok(!b.name&&!buildingTenant(b)&&!shopfronts.has(b))
  }
})

test('the southern row uses one roof for the five later shop points without moving the tram shelter',()=>{
  const pins=city.items.filter(({p:[x,z],type})=>type==='shop'&&x>2870&&x<2901&&z> -4924&&z< -4903)
  assert.deepEqual(pins.map(i=>i.node).sort(),[13380501095,13380501096,13380501097,13380501098,9430357520])
  for(const pin of pins)assert.ok(world.city.items.some(i=>i.type==='frontage'&&i.p===pin.p))
  const [row]=world.city.buildings.filter(b=>b.id===-9430357520)
  assert.equal(row.levels,1)
  assert.ok(!row.name&&!buildingTenant(row)&&!shopfronts.has(row))
  assert.ok(world.wall(2888,-4911,.32))
  assert.ok(world.wall(2887.45,-4916,.32))
  for(let s=-2;s<24;s+=.25)assert.ok(!world.wall(2875+.934*s+.36*2.7,-4912-.36*s+.934*2.7,.4))
  for(let x=2871;x<2903;x+=.5)assert.ok(!world.wall(x,-4910.39-(x-2868.5)*14.66/37.76,.35))
})

test('shop doors face both platforms and the counter faces the promenade across two tables',async()=>{
  const {sample}=await importSource(`
    import {doorways} from './src/doorways.ts'
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {clockwise} from './src/storefronts.ts'
    export function sample(building,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),
        bottom:-1,y:0,top:building.height,elevation:()=>0,lod})
      return {ok,doors}
    }`)
  for(const [id,count] of [[878954818,2],[878954819,2],[1430908333,1],[878954820,0],[-9430357520,4]]){
    const b=world.city.buildings.find(b=>b.id===id)!
    for(const lod of [0,1,2]){
      const {ok,doors}=sample(b,lod)
      assert.ok(ok)
      assert.equal(doors.length,lod?0:count)
      for(const {x,z,nx,nz,name,kind} of doors){
        assert.ok(id===-9430357520?nx<-.34&&nz<-.9:nx>.34&&nz>.88)
        assert.equal(kind,'shop')
        assert.equal(name,undefined)
        for(let d=.35;d<3.2;d+=.25)assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
      }
    }
  }
  const a=world.approaches.find(a=>a.buildingId===878954820)!
  assert.ok(-a.v>.9&&a.u<-.35)
  const at=(s:number,d:number):Point=>[a.x+s*a.u-d*a.v,a.z+s*a.v+d*a.u]
  const old=city.buildings.find(b=>b.id===878954820)!
  for(const s of [-1.83,1.83])assert.ok(world.wall(...at(s,4.8),.32))
  for(let d=.5;d<7;d+=.25){
    assert.ok(inside(...at(0,d),old.p))
    assert.ok(!world.wall(...at(0,d),.4))
  }
  assert.ok(world.wall(...at(0,-.1),.32))
})
