import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// The season is fixed when the page loads, so this file asks for winter first.
Object.assign(globalThis,{location:{search:'?qa&season=winter'}})
const {defaultSeason,pickSeason,winter}=await import('../src/season.ts')
const {forecasts,winterNames,winterPresets,seasons}=await import('../src/pauseMenu.ts')
const {falls,raining,slippery,settleWetness,damp,pools,rainfall,snowfall}=await import('../src/wetness.ts')
const {initialAtmosphere,lightingProfile}=await import('../src/lightingProfile.ts')
const {growCrown}=await import('../src/winterCrown.ts')
const {World}=await import('../src/geography.ts')
const {girth}=await import('../src/newYear/spruce.ts')
const {sites}=await import('../src/newYear/plan.ts')

test('an address wins over a saved season, and checks ignore what was saved',()=>{
  assert.ok(winter)
  assert.equal(pickSeason('?season=winter','summer'),'winter')
  assert.equal(pickSeason('?season=summer','winter'),'summer')
  assert.equal(pickSeason('','winter'),'winter')
  assert.equal(pickSeason('?qa','winter'),'summer')
  assert.equal(pickSeason('',null),defaultSeason)
  assert.equal(pickSeason('?season=autumn','spring'),defaultSeason)
  assert.deepEqual(seasons.map(s=>s[0]),['summer','winter'])
})

test('in winter it snows where it would rain, and nothing gets wet',()=>{
  assert.deepEqual(forecasts.map(f=>f[0]).filter(falls),['Rain','Storm'])
  assert.deepEqual(Object.keys(winterNames).sort(),forecasts.map(f=>f[0]).filter(falls).sort())
  for(const [w] of forecasts){assert.ok(!raining(w));assert.ok(slippery(w))}
  settleWetness('Storm')
  assert.deepEqual([damp.value,pools.value,rainfall.value],[0,0,0])
  const blizzard=snowfall.value
  settleWetness('Rain')
  assert.ok(blizzard>snowfall.value&&snowfall.value>0)
  settleWetness('Clear')
  assert.equal(snowfall.value,0)
})

test('winter opens at dusk in falling snow and the December day is short',()=>{
  assert.ok(falls(initialAtmosphere.weather))
  const day=(h:number)=>lightingProfile(h,'Clear').day
  assert.ok(day(12)>.8)
  // In June both hours are broad daylight.
  assert.ok(day(17.5)<.05&&day(6)<.05)
  for(const [,h] of winterPresets)assert.ok(h>=0&&h<24)
})

test('bare crowns are full trees that fit their picture',()=>{
  for(const species of [0,1,2,3]){
    const crown=growCrown(species,500)
    assert.ok(JSON.stringify(crown).length>5000,`species ${species}`)
  }
})

const city=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
test('every New Year tree stands clear of walls, water and carriageways',()=>{
  const world=new World(city)
  assert.ok(sites.length>=11)
  for(const {id,name,at:[x,z],out=0,...tree} of sites){
    const reach=Math.max(girth(tree,.05),out)
    // Two trees stood on drained basins that winter.
    const basin=id==='fair'||id==='boulevard'
    for(let a=0;a<16;a++){
      const u=x+Math.cos(a*Math.PI/8)*reach,v=z+Math.sin(a*Math.PI/8)*reach
      assert.ok(basin||!world.wet(u,v),`${name}: water`)
      assert.ok(!world.wall(u,v,.2),`${name}: wall`)
      const walk=world.street(u,v)
      assert.ok(!walk.edge||walk.d>.5,`${name}: footway`)
      const {edge,d}=world.street(u,v,false,true)
      assert.ok(!edge||d>edge.r.w/2,`${name}: carriageway`)
    }
  }
})
