import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {distance, isDrive, nearest, World} from '../src/geography.ts'
import type {City, Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const intersection:Point=[2573.99,-4562.65]

test('the Lassalia courtyard and the mapped roads on both sides of the old boundary are playable',()=>{
  const world=new World(city)
  const target=city.buildings.find(b=>b.id===311086361)
  assert.equal(target?.number,'63')
  assert.equal(target.levels,5)
  for(const id of [311086402,311086521,311086519])assert.ok(city.buildings.some(b=>b.id===id),String(id))
  assert.ok(city.terrain.z<city.bounds[1])
  assert.ok(Math.abs(world.height(2573,-4520)-world.height(2684,-3335))>1)
  assert.ok(!world.wall(...intersection,1)&&!world.wet(...intersection))

  // The divided Demokratychna carriageways permit different outbound and inbound chains.
  const seam:Point=[2684.09,-3335.08]
  const links: [Point, number, number][]=[
    [[2866.78,-3585.24],213848561,916267617],
    [[2842.92,-3663.53],916267617,82384495],
    [[2641.59,-4176.27],82384495,82405069],
    [[2709.53,-4203.35],82405069,82405211],
    [[2649.13,-4358.34],82405211,1289618437],
    [[2807.11,-3956.13],82405211,82403546],
    [[2730.09,-3923.93],82403546,213848571],
    [[2866.78,-3585.24],213848571,213848561],
  ]
  const roads=new Map(city.roads.map(r=>[r.id,r]))
  for(const [p,...ids] of [...links,[seam,213848561,213848561],[intersection,1289618437,83903327]] as const){
    for(const id of ids){
      const road=roads.get(id)
      assert.ok(road&&isDrive(road),String(id))
      assert.ok(road.p.slice(1).some((b,i)=>distance(p,nearest(...p,road.p[i],b))<.25),String(id))
    }
    assert.ok(!world.wall(...p,1)&&!world.wet(...p),p.join())
  }
})

test('a car can enter the reconstructed yard and both door walks approach the courtyard face',()=>{
  const world=new World(city)
  const drive=world.city.roads.find(r=>r.id===-311086361)!
  assert.ok(drive&&isDrive(drive))
  assert.ok(world.city.roads.find(r=>r.id===83903327)?.p.includes(drive.p[0]))
  for(const [i,b] of drive.p.slice(1).entries()){
    const a=drive.p[i]
    const n=Math.ceil(distance(a,b))
    for(let j=0;j<=n;j++){
      const p:Point=[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]
      assert.ok(!world.wall(...p,1.1)&&!world.wet(...p),p.join())
    }
  }
  for(const id of [-311086362,-311086363]){
    const walk=world.city.roads.find(r=>r.id===id)!
    assert.equal(walk.type,'footway')
    assert.ok(!world.wall(...walk.p[0],.4))
    assert.ok(world.wall(walk.p[0][0]+1,walk.p[0][1],.4))
  }
})
