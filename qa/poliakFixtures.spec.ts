import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World,nearest,distance,isDrive} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {avenueCanopy} from '../src/poliakCanopy.ts'
import {polyakWalk} from '../src/polyakWalk.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8')),w=new World(city)

test('the two high street posters leave the return walk, the boarding point and the carriageway clear',async()=>{
  const {plazaBoards}=await import('../src/aprilPlan.ts')
  const hit=buildLandmarkObstacles(city)
  const trees=avenueCanopy(w)
  const stop=city.items.find(i=>i.type==='bus_stop'&&distance(i.p,[167.26,-381.61])<1)!
  assert.equal(plazaBoards.length,2)
  for(const {p} of plazaBoards){
    assert.ok(hit(...p,.079))
    assert.ok(!w.wall(...p,1.52)&&!w.wet(...p))
    assert.ok(distance(p,stop.p)>9.7)
    assert.ok(w.near(...p).edges.every(e=>distance(p,nearest(...p,e.a,e.b))>e.r.w*.5+(isDrive(e.r)?1.73:.65)))
    assert.ok(trees.every(([x,z])=>distance(p,[x,z])>3.2))
    assert.ok(polyakWalk.slice(1).every((q,i)=>distance(p,nearest(...p,q,polyakWalk[i]))>4))
  }
})

test('the curved posts are restricted to the eleven wired Sobornyi standards on the two photographed blocks',async()=>{
  const {squareMast}=await import('../src/aprilPlan.ts')
  const found=new Map<string,number>()
  for(const c of w.cells.values())for(const edge of c.edges){
    for(const line of edge.wires??[])for(const {x,z} of line.poles){
      if(!squareMast(x,z))continue
      assert.equal(edge.r.name,'Соборний проспект')
      found.set([x,z].join(),edge.r.id)
    }
  }
  assert.deepEqual(new Set(found.values()),new Set([160348224,213514945,29498247,160348220]))
  assert.equal(found.size,11)
})
