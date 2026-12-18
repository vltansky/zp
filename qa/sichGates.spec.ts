import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {sichGateSites} from '../src/sichGatePlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
// Gate-tagged nodes on OSM palisade way 109161124, independent of the model.
const mapped: [Point,number,boolean][]=[
  [[-2609.23,-748.29],426011450,true],
  [[-2710.36,-874.68],426011446,true],
  [[-2692.32,-892.18],426010885,false]
]

test('model every freestanding Sich gate on the surveyed wall and its path',()=>{
  const gates=sichGateSites(city)
  assert.deepEqual(gates.map(g=>g.anchor),mapped.map(([p])=>p))
  const occupied=buildLandmarkObstacles(city)
  for(const [anchor,road,through] of mapped){
    const gate=gates.find(g=>g.anchor===anchor||g.anchor.every((v,i)=>v===anchor[i]))!
    const path=city.roads.find(r=>r.id===road)!
    const index=path.p.findIndex(p=>p.every((v,i)=>v===anchor[i]))
    assert.ok(index>=0)
    assert.equal(occupied(...gate.center,.25),!through)
    for(const p of gate.posts)assert.ok(occupied(...p,.25))
    if(!through)continue
    assert.ok(index>0&&index<path.p.length-1)
    for(const end of [path.p[index-1],path.p[index+1]]){
      for(let m=0;m<=10;m++){
        const t=m/20
        assert.ok(!occupied(anchor[0]+(end[0]-anchor[0])*t,anchor[1]+(end[1]-anchor[1])*t,.28),String(road))
      }
    }
  }
})
