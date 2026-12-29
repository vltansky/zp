import {packedWorld} from './packedWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {distance,inArea,nearest} from '../src/geography.ts'
import {stalevarivBooths} from '../src/places/scenery/panoramaCorners.ts'
import {kintoWall} from '../src/metalYardPassportPlan.ts'
import type {Point} from '../src/types.ts'

const w=packedWorld.world

test('the kiosks from the Сталеварів notes stand clear of walls and roads and can be reached',()=>{
  for(const {id,p:[p],angle=0,size} of stalevarivBooths){
    assert.ok(w.near(...p).details.some(d=>d.id===id),id)
    assert.ok(w.wall(...p,.1),id+' is solid')
    const reach=Math.hypot(size!.width,size!.depth)/2
    for(const b of w.near(...p).walls)for(let i=0;i<b.p.length;i++)
      assert.ok(distance(p,nearest(...p,b.p[i],b.p[(i+1)%b.p.length]))>size!.depth/2+.3,id+' by '+b.id)
    for(const e of w.near(...p).edges)if(e.r.type!=='footway')
      assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+reach*.7,id+' on '+e.r.id)
    // One side at least has room for a buyer.
    assert.ok([0,1,2,3].some(k=>{
      const a=angle+k*Math.PI/2,d=reach+.6
      return !w.wall(p[0]+Math.sin(a)*d,p[1]+Math.cos(a)*d,.35)
    }),id+' has no free side')
  }
})

test('the café porch on вул. Зелінського is solid and the pavement in front is free',()=>{
  const b=w.city.buildings.find(b=>b.id===49046997)!
  const [x,z]=b.p[7],[u,v]=[b.p[6][0]-x,b.p[6][1]-z],l=Math.hypot(u,v)
  const at=(along:number,out:number):Point=>[x+u/l*along-v/l*out,z+v/l*along+u/l*out]
  const [left,right]=kintoWall.porch
  for(const along of [left+.3,(left+right)/2,right-.3]){
    assert.ok(w.wall(...at(along,kintoWall.reach/2),.1))
    const front=at(along,kintoWall.reach+.8)
    assert.ok(!w.wall(...front,.35))
    assert.ok(w.near(...front).areas.some(a=>a.type==='pedestrian'&&inArea(...front,a)))
  }
})
