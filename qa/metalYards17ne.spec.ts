import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {buildingStyle} from '../src/buildingStyle.ts'
import {zelinskoho5,zelinskohoFence,zelinskohoOwnsPier,zelinskohoPierRadius} from '../src/damYards17Plan.ts'
import {distance,nearest} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import type {City} from '../src/types.ts'
import type {MapDetail} from '../src/mapDetail.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const details:MapDetail[]=JSON.parse(readFileSync(new URL('../data/details.json',import.meta.url),'utf8'))
const street=city.roads.find(r=>r.id===36900730)!

test('the photographed end of Zelinskoho 5 retains its low silhouette',()=>{
  const building=city.buildings.find(b=>b.id===zelinskoho5)!
  assert.equal(building.p.length,4)
  const {levels,rise}=buildingStyle(building)
  assert.equal(levels,1)
  assert.ok(rise>4&&rise<5)
})

test('the 2016 fence uses both mapped street runs and shares only one pier at the seam',()=>{
  const collision=buildLandmarkObstacles({...city,details})
  const piers=new Set<string>()
  const runs=details.filter(d=>zelinskohoFence(d.id,d.p))
  assert.equal(runs.length,2)
  for(const run of runs){
    const posts=zelinskohoFence(run.id,run.p)!
    assert.deepEqual(posts[0],run.p[0])
    assert.ok(distance(posts.at(-1)!,run.p[1])<.001)
    for(const [i,p] of posts.entries()){
      if(!zelinskohoOwnsPier(run.id,i,posts.length))continue
      assert.ok(!piers.has(p.join(',')))
      piers.add(p.join(','))
      assert.ok(collision(p[0]+zelinskohoPierRadius*.7,p[1],.05))
      assert.ok(street.p.slice(1).every((end,j)=>distance(p,nearest(...p,street.p[j],end))>street.w/2+zelinskohoPierRadius))
    }
  }
  assert.equal(piers.size,12)
  assert.ok(!collision(529.67,-301.18,.93))
  assert.equal(zelinskohoFence('osm/w117691350#1',[[0,0],[1,0]]),undefined)
})
