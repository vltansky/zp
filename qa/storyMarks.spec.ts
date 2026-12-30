import assert from 'node:assert/strict'
import {test} from 'node:test'
import {markSpots} from '../src/discover/marks.ts'
import {discoveries} from '../src/discover/places.ts'
import {shape} from '../src/controlIcons.ts'
import {inside,isDrive,isRail,nearest} from '../src/geography.ts'
import type {Point} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld
test('a sign stands beside every place, on open ground',()=>{
  for(const d of discoveries){
    const spots=markSpots(world,d)
    assert.ok(spots.length,d.id+' has no sign')
    assert.ok(shape(d.kind),d.id)
    for(const [x,z] of spots){
      assert.ok(!world.wall(x,z,.4)&&!world.wet(x,z),d.id+' has its sign in a wall or in water')
      const away=Math.min(...d.at.map(p=>Math.hypot(p[0]-x,p[1]-z)))
      assert.ok(away<=Math.max(d.reach,80),d.id+' has its sign '+Math.round(away)+' m away')
    }
  }
})

const ranks=['primary','secondary','tertiary']
// Where a building is looked at from: the most important street within 130 m, then the nearest.
// A spot surveyed in data/city.json wins: the circus faces its square, not that street.
// Without a street nearby there is no main side, as in a park or on the island.
function front([x,z]:Point){
  let best:{p:Point;d:number;rank:number;name:string}|undefined
  for(const r of world.city.roads){
    const rank=ranks.indexOf(r.type)
    if(!r.name||rank<0)continue
    for(let i=1;i<r.p.length;i++){
      const q=nearest(x,z,r.p[i-1],r.p[i]),p:Point=[q[0],q[1]],d=Math.hypot(p[0]-x,p[1]-z)
      if(d<130&&(!best||rank<best.rank||rank===best.rank&&d<best.d))best={p,d,rank,name:r.name}
    }
  }
  const place=best&&world.city.places.find(p=>Math.hypot(p.target[0]-x,p.target[1]-z)<45&&Math.hypot(p.p[0]-x,p.p[1]-z)>20)
  return place?{p:place.p,name:place.name}:best
}
const turn=(a:Point,b:Point,c:Point)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const cross=(a:Point,b:Point,c:Point,d:Point)=>turn(a,b,c)*turn(a,b,d)<0&&turn(c,d,a)*turn(c,d,b)<0
test('a building never hides its sign from its main street',()=>{
  const hidden:string[]=[]
  let checked=0
  for(const d of discoveries){
    const at=d.at[0],walls=world.near(...at).walls.find(b=>inside(...at,b.p))?.p,street=walls&&front(at)
    if(!walls||!street)continue
    checked++
    for(const s of markSpots(world,d))
      if(walls.some((p,i)=>cross(street.p,s,p,walls[(i+1)%walls.length])))hidden.push(d.id+' from '+street.name)
  }
  assert.deepEqual(hidden,[])
  assert.ok(checked>20,'only '+checked+' buildings looked at')
})

test('no sign stands in a lane or on rails',()=>{
  const wrong:string[]=[]
  for(const d of discoveries)for(const [x,z] of markSpots(world,d)){
    for(const {a,b,r} of world.near(x,z).edges){
      if(!isRail(r)&&(!isDrive(r)||r.type==='service'||r.type==='track'))continue
      const [u,v]=nearest(x,z,a,b),inwards=r.w/2-Math.hypot(u-x,v-z)
      if(inwards>0){wrong.push(d.id+' '+inwards.toFixed(1)+' m into '+(r.name??r.id));break}
    }
  }
  assert.deepEqual(wrong,[])
})
