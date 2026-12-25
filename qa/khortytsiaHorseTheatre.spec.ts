import {World,distance,inside,nearest} from '../src/geography.ts'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import type {Point} from '../src/types.ts'
import {arenaRing,at,atMill,carts,gate,hangar,hangarId,hangarLocal,hulls,huts,inHangar,local,mill,millId,palisade,rails,
  show,stable,stalls,stands,tavern,tavernId,theatreId,tower,wicket,yardRing} from '../src/khortytsia/plans/horseTheatre.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const landmark=buildLandmarkObstacles(w.city)
const outline=(id:number)=>w.city.buildings.find(b=>b.id===id)!.p
const walker=.32
const shut=([x,z]:Point,r=walker)=>w.wall(x,z,r,undefined,true,w.height(x,z))
const obstacles=(p:Point,r=walker)=>shut(p,r)||landmark(...p,r)

// Flood fill on a half-metre grid from the car park.
const from:Point=[1885,5630],step=.5
const reached=new Set<string>(),cell=(x:number,z:number)=>Math.round((x-from[0])/step)+','+Math.round((z-from[1])/step)
const queue:Point[]=[from]
reached.add(cell(...from))
for(let i=0;i<queue.length;i++)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const p:Point=[queue[i][0]+a*step,queue[i][1]+b*step],id=cell(...p)
  if(p[0]<1715||p[0]>1925||p[1]<5510||p[1]>5690||reached.has(id)||obstacles(p))continue
  reached.add(id);queue.push(p)
}
const reachable=(p:Point)=>[-1,0,1].some(i=>[-1,0,1].some(j=>reached.has(cell(p[0]+i*step,p[1]+j*step))))

test('the plan frame reproduces the four OSM outlines',()=>{
  const theatre=outline(theatreId)
  for(const p of [...yardRing,...arenaRing])assert.ok(theatre.some(q=>distance(p,q)<.02),String(p))
  for(const [x,z] of outline(tavernId)){
    const [u,n]=local(x,z)
    assert.ok(Math.abs(Math.abs(u-tavern.u)-tavern.w/2)<.3&&Math.abs(Math.abs(n-tavern.n)-tavern.d/2)<.3)
  }
  for(const p of outline(hangarId)){
    const [s,t]=hangarLocal(...p)
    assert.ok(Math.min(Math.abs(s),Math.abs(s-hangar.length))<.3&&Math.abs(Math.abs(t)-hangar.width/2)<.3)
  }
  for(const a of [-1,1])for(const b of [-1,1])
    assert.ok(outline(millId).some(q=>distance(q,atMill(a*mill.w/2,b*mill.d/2))<.3))
})

test('a visitor walks from the car park into the yard, the arena and the hangar',()=>{
  const goals:Record<string,Point>={
    yard:at(88,55),arena:at(60,14),'west lobe':at(0,14),'back gate':at(18,wicket.n),road:[1790,5665],
    'hangar aisle':inHangar(20,0),'hangar end':inHangar(hangar.length-1.5,-1),'service road':[1806,5531],
  }
  for(const [name,p] of Object.entries(goals))assert.ok(reachable(p),name)
  // No reached yard cell is a pocket: the fill is symmetric, so it also leads out.
  const theatre=outline(theatreId)
  assert.ok(queue.filter(p=>inside(...p,theatre)).length*step*step>4500)
})

test('fences, huts and hulls are solid, with openings only at the gates',()=>{
  for(const [a,b] of [...palisade,...rails])assert.ok(obstacles([(a[0]+b[0])/2,(a[1]+b[1])/2]))
  for(const h of huts)assert.ok(obstacles(at(h.u,h.n)))
  for(const u of stands.at)assert.ok(obstacles(at(u,stands.front+1)))
  for(const h of hulls)assert.ok(obstacles(inHangar(h.s,h.t)))
  for(const p of [at(stable.u,stable.n),at(tavern.u,tavern.n),at(tower.u+tower.half,tower.n+tower.half),mill.p,
    inHangar(20,hangar.width/2)])assert.ok(obstacles(p))
  assert.ok(!obstacles(at(103.7,gate.n),1))
  assert.ok(!obstacles(inHangar(0,0),.7))
})

test('nothing stands on a road, in water or inside another object',()=>{
  const objects:[Point,number][]=[...huts.map(h=>[at(h.u,h.n),h.w/2] as [Point,number]),...stalls.map(s=>[at(s.u,s.n),1.8] as [Point,number]),
    ...carts.map(c=>[at(c.u,c.n),1.6] as [Point,number]),[at(tower.u,tower.n),1.8],[at(show.gift.u,show.gift.n),.8]]
  for(const [i,[p,r]] of objects.entries()){
    assert.ok(inside(...p,outline(theatreId))&&!w.wet(...p))
    for(const e of w.near(...p).edges)assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+r,String(p))
    for(const [q,s] of objects.slice(i+1))assert.ok(distance(p,q)>r+s,`${p} ${q}`)
  }
  for(const e of w.near(...mill.p).edges)assert.ok(distance(mill.p,nearest(...mill.p,e.a,e.b))>e.r.w/2+mill.d)
})

test('the car park and both roads stay drivable',()=>{
  const drive=([x,z]:Point)=>!landmark(x,z,.93)
  for(let t=0;t<=1;t+=.02){
    assert.ok(drive([1790+t*36.8,5649+t*30.5]))
    assert.ok(drive([1800.7+t*9,5521.3+t*13.2]))
    assert.ok(drive([1872.7+t*9,5641-t*53.6]))
  }
  for(const p of [[1870,5615],[1885,5630],[1870,5650]] as Point[])assert.ok(drive(p))
})

test('hull sizes and the Chaika follow the published lengths',()=>{
  const [chaika,brig]=hulls
  assert.equal(chaika.length,18)
  assert.equal(brig.length,20)
  const [s,t]=hangarLocal(1857.49,5571.05)
  assert.ok(Math.abs(s-chaika.s)<chaika.length/2&&t<0)
  for(const h of hulls)assert.ok(h.s-h.length/2>1&&h.s+h.length/2<hangar.length-1&&Math.abs(h.t)+h.beam/2<hangar.width/2-1)
})
