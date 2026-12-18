import {onPoliakSpan,pierSites,spanPoint} from '../src/poliakSpan.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {World,distance,nearest} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const bridges=city.roads.filter(r=>r.bridge)
const world=new World(city)
const hit=buildLandmarkObstacles(world.city)
const east:Point=[36.06,-512.9],west:Point=[-15.565,-554.335]
const length=distance(east,west),u=(east[0]-west[0])/length,v=(east[1]-west[1])/length
function at(s:number,t:number):Point{return [west[0]+u*s-v*t,west[1]+v*s+u*t]}

test('one surveyed crossing owns both Sobornyi roadways and both walking ways',()=>{
  const avenue=bridges.filter(r=>r.name==='Соборний проспект')
  assert.equal(avenue.length,4)
  const rails=city.roads.filter(r=>r.type==='rail')
  // Select against the raw map, independently of the renderer and collision IDs.
  const overRail=avenue.filter(r=>rails.some(track=>track.p.slice(1).some((b,i)=>{
    const p=nearest(...at(30,0),track.p[i],b)
    return distance(p,nearest(...p,r.p[0],r.p.at(-1)!))<11
  })))
  assert.equal(overRail.length,2)
  const sidewalks=bridges.filter(r=>r.footway==='sidewalk'&&r.p.every(p=>distance(p,nearest(...p,east,west))<18))
  assert.equal(sidewalks.length,2)
  assert.deepEqual(new Set(bridges.filter(onPoliakSpan)),new Set([...overRail,...sidewalks]))
  assert.ok(!city.roads.some(r=>!r.bridge&&onPoliakSpan(r)))
})

test('one road surface crosses the tracks, with kerbs confined to its two outside edges',()=>{
  for(let s=6;s<length-6;s+=.81){
    const y=(t:number)=>world.ground(...at(s,t))
    for(const side of [-1,1]){
      assert.ok(y(side*12.62)-y(side*10.44)>.085,'no pedestrian kerb at '+[s,side])
      for(let d=.25;d<10.83;d+=.25)assert.ok(Math.abs(y(side*d)-y(side*(d-.25)))<.024)
      for(const t of [4,9.43,12.35])assert.ok(!hit(...at(s,t*side),.33),'lane blocked at '+[s,t,side])
    }
  }
})

test('the four finials, masonry bases and outside railings share the same footing',()=>{
  assert.equal(pierSites.length,4)
  for(const {s,t,sign} of pierSites){
    assert.ok(hit(...spanPoint(s,t),.1))
    assert.ok(hit(...spanPoint(s+sign*1.93,t),.1),'stone sphere unprotected')
    assert.ok(!hit(...spanPoint(s,t*.72),.22),'pedestrian cannot pass the column')
  }
  for(const t of [-14.82,14.82])for(let s=1;s<length;s+=.33){
    assert.ok(hit(...at(s,t),.19),'rail gap at '+[s,t])
  }
})
