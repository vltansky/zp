import {packedWorld} from './packedWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {distance} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {bandura,board,church,horse,inGlade,masts,oak,oakPlace,stones,table,withOakGlade} from '../src/oakGlade/plan.ts'
import {oakWood} from '../src/oakGlade/tree.ts'
import type {Point} from '../src/types.ts'

const {world:w}=packedWorld
const landmark=buildLandmarkObstacles(w.city)
const at=({x,z}:{x:number;z:number}):Point=>[oak[0]+x,oak[1]+z]
const open=(x:number,z:number,r=.32)=>!w.wall(x,z,r)&&!landmark(x,z,r)
const [left]=w.city.bounds

test('the oak is one more destination and leaves the mapped city alone',()=>{
  assert.equal(w.city.places.at(-1)!.id,'oak')
  assert.equal(w.city.places.filter(p=>p.id==='oak').length,1)
  assert.equal(withOakGlade(w.city),w.city,'a second pass adds nothing')
  assert.ok(oak[0]>left+900)
  const cut={...w.city,places:w.city.places.slice(0,-1),bounds:[-600,-600,600,600] as typeof w.city.bounds}
  assert.equal(withOakGlade(cut),cut,'the opening district stays as it was')
})
test('the street continues across the former glade boundary',()=>{
  const road=w.city.roads.find(r=>r.id===110246448)!
  let crossed=false
  for(const [i,b] of road.p.slice(1).entries()){
    const a=road.p[i]
    if(inGlade(...a)===inGlade(...b))continue
    crossed=true
    const n=Math.ceil(distance(a,b))
    for(let j=0;j<=n;j++)assert.ok(open(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n,.93))
  }
  assert.ok(crossed)
  assert.ok(w.wall(left-20,-2357,.32),'the edge of the city still holds')
  assert.ok(open(...oakPlace.p)&&inGlade(...oakPlace.p))
  assert.ok(open(oakPlace.p[0],oakPlace.p[1],.93),'a car fits on the street')
})
test('a walker gets from the street to the alley and not over the rail fence',()=>{
  const step=.6,seen=new Set<string>(),queue:[number,number][]=[[0,0]]
  const spot=(i:number,j:number):Point=>[oakPlace.p[0]+i*step,oakPlace.p[1]+j*step]
  while(queue.length){
    const [i,j]=queue.pop()!,k=i+','+j
    if(seen.has(k)||!inGlade(...spot(i,j))||!open(...spot(i,j)))continue
    seen.add(k)
    queue.push([i+1,j],[i-1,j],[i,j+1],[i,j-1])
  }
  const reached=[...seen].map(k=>spot(...k.split(',').map(Number) as Point))
  for(const p of [horse,bandura,church,table,board])assert.ok(reached.some(q=>distance(q,at(p))<7),JSON.stringify(p))
  assert.ok(!reached.some(q=>distance(q,oak)<11.5))
})
test('nothing of the park stands on a street or a path',()=>{
  const roads=w.city.roads.filter(r=>r.p.some(p=>distance(p,oak)<200))
  assert.equal(roads.length,14)
  for(const id of [110246408,110246448,186902330,56234356,1468291729,1468291730])
    assert.equal(roads.filter(r=>r.id===id).length,1,String(id))
  for(const p of [...stones,...masts.map(m=>({x:m.foot[0],z:m.foot[1]})),horse,bandura,table,board]){
    const [x,z]=at(p)
    for(const r of roads)for(let i=1;i<r.p.length;i++){
      const [a,b]=[r.p[i-1],r.p[i]],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
      assert.ok(Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)>r.w/2+.3,`${JSON.stringify(p)} on ${r.name??r.id}`)
    }
  }
})
test('the trunk keeps the measured girth of 6.32 m',()=>{
  const p=oakWood(1).getAttribute('position') as T.BufferAttribute,rim=new Map<number,number>()
  for(let i=0;i<p.count;i++){
    const [x,y,z]=[p.getX(i),p.getY(i),p.getZ(i)],r=Math.hypot(x,z)
    // Limbs lie against the west and east sides, so take the inner surface.
    if(Math.abs(y-1.3)<.12&&r>.55&&r<1.6){const k=Math.round(Math.atan2(x,z)*6);rim.set(k,Math.min(rim.get(k)??9,r))}
  }
  const mean=[...rim.values()].reduce((a,b)=>a+b)/rim.size
  assert.ok(rim.size>30&&Math.abs(mean*2*Math.PI-6.32)<.8,`${rim.size} ${mean*2*Math.PI}`)
})
