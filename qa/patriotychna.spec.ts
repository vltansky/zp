import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {columns,litterOf,planLitter} from '../src/litterPlan.ts'
import {Player} from '../src/motion.ts'
import {roadCrossings,roadClear,walkSlab} from '../src/roadOverpasses.ts'
import type {Point} from '../src/types.ts'

const {world:w,city}=packedWorld
const way=(id:number)=>city.roads.find(r=>r.id===id)!
const span=way(222387585)
const [a,b]=span.p
const edge=w.near(...a).edges.find(e=>e.r===span)!
const u=(b[0]-a[0])/edge.len,v=(b[1]-a[1])/edge.len

test('Patriotychna stair and both banks stay connected in both directions',()=>{
  const stairs=w.deckProfiles.get(span)?.stairs
  assert.ok(stairs?.inline)
  const path=[...way(1436487808).p.slice(-2),a,...way(222387586).p]
  assert.deepEqual(way(56227923).p,path.slice(1,3))
  assert.deepEqual(path[3],b)
  for(const route of [path,[...path].reverse()]){
    const p=new Player(w)
    p.y=w.height(...route[0])
    for(let k=1;k<route.length;k++){
      const [x,z]=route[k-1],[ex,ez]=route[k]
      const n=2*Math.ceil(Math.hypot(ex-x,ez-z)*5)
      for(let i=0;i<=n;i++){
        const X=x+(ex-x)*i/n,Z=z+(ez-z)*i/n
        assert.ok(p.free(X,Z,false,0,true),`blocked on foot at ${X},${Z}`)
        const next=w.ground(X,Z,p.y)
        assert.ok(Math.abs(next-p.y)<.19,`height jump at ${X},${Z}`)
        if(i===n/2&&Math.abs(ez-z)>40)assert.ok(next-w.height(X,Z)>6)
        p.y=next
      }
    }
    assert.ok(Math.abs(p.y-w.height(...route.at(-1)!))<.02)
  }
})

test('Patriotychna keeps both lanes and walking approaches below the bridge',()=>{
  const [{x,z,under}]=roadCrossings(city.roads,span)
  assert.equal(under.id,23549516)
  const [from,to]=under.p.slice(4,6),length=Math.hypot(to[0]-from[0],to[1]-from[1])
  const dx=(to[0]-from[0])/length,dz=(to[1]-from[1])/length
  for(const dir of [-1,1])for(const drive of [false,true]){
    const p=new Player(w),offset=dir*(drive?under.w/4:under.w/2+.65)
    p.drive=drive
    p.y=w.height(x,z)
    for(let j=-180;j<=180;j++){
      const X=x+dx*j*.1*dir-dz*offset,Z=z+dz*j*.1*dir+dx*offset
      assert.ok(p.free(X,Z,drive,Math.atan2(dir*dx,-dir*dz),true),`blocked at ${X},${Z}`)
      p.y=w.ground(X,Z,p.y,drive)
      assert.equal(p.y,w.height(X,Z))
      if(Math.abs(j)<=24){
        const s=(X-a[0])*u+(Z-a[1])*v
        assert.ok(w.deck(edge,s/edge.len)-walkSlab-p.y>=roadClear)
      }
    }
  }
})

test('both tram contact wires stay below the drawn slab across its full width',()=>{
  const point=(s:number,t:number):Point=>[a[0]+u*s-v*t,a[1]+v*s+u*t]
  const tracks=new Set<number>()
  for(const rail of w.near(...point(15,0)).edges){
    if(rail.r.tramPower!=='contact_line')continue
    const n=Math.ceil(rail.len/6)
    const h=(i:number)=>w.height(rail.a[0]+(rail.b[0]-rail.a[0])*i/n,rail.a[1]+(rail.b[1]-rail.a[1])*i/n)
    for(let k=0;k<n;k++){
      for(let j=0;j<=60;j++){
        const t=(k+j/60)/n
        const x=rail.a[0]+(rail.b[0]-rail.a[0])*t-a[0],z=rail.a[1]+(rail.b[1]-rail.a[1])*t-a[1]
        const s=x*u+z*v
        if(s<0||s>edge.len||Math.abs(z*u-x*v)>2.65)continue
        const wire=6.2+h(k)*(1-j/60)+h(k+1)*j/60
        assert.ok(w.deck(edge,s/edge.len)-walkSlab-wire>.2)
        tracks.add(rail.r.id)
      }
    }
  }
  assert.deepEqual(tracks,new Set([162943132,1006431811]))
})

test('litter beside the raised span does not stretch down to the gutter',()=>{
  const cell=w.near(2424,1780)
  for(const _ of planLitter(w,cell));
  const plan=litterOf(cell)!
  assert.ok(plan.length)
  for(let i=0;i<plan.length;i+=columns){
    assert.ok(Math.abs(plan[i+6])<=.5&&Math.abs(plan[i+7])<=.5)
  }
})
