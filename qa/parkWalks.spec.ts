import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest,inArea} from '../src/geography.ts'
import {parkWalks,isParkWalk} from '../src/parkWalks.ts'
import {promenade} from '../src/boulevard.ts'
import {offset} from '../src/benchPlan.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
test('park walks keep pedestrian and vehicle lanes clear and have one owner per fixture',()=>{
  const seen=new Set<string>()
  const counts=new Map<string,number>()
  for(const c of [...w.cells.values()])for(const {x,z,a,kind} of parkWalks(w,c)){
    assert.equal(c,w.near(x,z))
    if(kind==='tree')assert.ok(!inArea(x,z,{type:'pedestrian',p:promenade}),'tree inside paved fountain apron')
    assert.ok(!seen.has(x+','+z))
    seen.add(x+','+z)
    for(const d of kind==='seat'?[-1,0,1]:[0]){
      const p=offset([x,z],a,d)
      assert.ok(!w.wet(...p)&&!w.wall(...p,.25))
      for(const e of c.edges)assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.26)
    }
    const place=isParkWalk(x,z)?'bulvar':Math.hypot(x-376,z-923)<120?'balka':
      Math.hypot(x-537,z-1824)<180?'rainbow':Math.hypot(x-472,z-472)<230?'labour':'other'
    const k=place+'/'+kind
    counts.set(k,(counts.get(k)??0)+1)
  }
  console.log(Object.fromEntries(counts))
  for(const place of ['bulvar','balka','rainbow','labour','other'])assert.ok(counts.has(place+'/seat'),place)
})

test('paths on peripheral squares and boulevards also get resting places',()=>{
  const seats=[...w.cells.values()].flatMap(c=>parkWalks(w,c)).filter(p=>p.kind==='seat')
  for(const [x,z] of [[5717,6206],[-4093,-2705],[5504,5196],[4336,2861]]){
    assert.ok(seats.some(s=>Math.hypot(s.x-x,s.z-z)<90),String([x,z]))
  }
})
