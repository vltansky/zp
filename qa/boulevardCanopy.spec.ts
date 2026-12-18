import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {pavement,onPaving} from '../src/pavement.ts'
import {boulevardCanopy} from '../src/boulevardCanopy.ts'
import {parkWalks} from '../src/parkWalks.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
test('both boulevards have planted verges clear of streets and paths',()=>{
  const all=[...world.cells.values()].flatMap(c=>parkWalks(world,c).filter(t=>t.kind==='tree'))
  const extra=[...world.cells.values()].flatMap(c=>{
    const trees=boulevardCanopy(world,c)
    for(const {x,z} of trees){
      assert.equal(c,world.near(x,z))
      const {walks,margins}=pavement(world,c)
      assert.ok(!onPaving(walks,x,z)&&!onPaving(margins,x,z))
      assert.ok(!world.wall(x,z,3)&&!world.wet(x,z))
      for(const e of c.edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+1.2)
    }
    return trees
  })
  assert.ok(extra.filter(t=>Math.hypot(t.x+857,t.z+1632)<34).length>=7)
  console.log('inferred crowns',extra.length)
  for(const [x,z] of [[-296,819],[-577,1160],[257,169],[-857,-1574],[-976,-1440]]){
    const near=[...all,...extra].filter(p=>Math.hypot(x-p.x,z-p.z)<65)
    console.log(x,near.length)
    assert.ok(near.length>=15,String(x))
  }
})

test('Belfort has canopy along both halves of the mapped promenade',()=>{
  const trees=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
  for(const [x,z] of [[-4059,-2645],[-3939,-2494]]){
    assert.ok(trees.some(t=>Math.hypot(t.x-x,t.z-z)<65),String(x))
  }
})
