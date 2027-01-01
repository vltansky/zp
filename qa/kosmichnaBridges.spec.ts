import assert from 'node:assert/strict'
import test from 'node:test'
import {Player} from '../src/motion.ts'
import {roadCrossings,walkSlab} from '../src/roadOverpasses.ts'
import {packedWorld} from './packedWorld.ts'

const {city,world:w}=packedWorld
for(const id of [214173262,214173266]){
  const span=city.roads.find(r=>r.id===id)!
  test('Kosmichna '+id+' connects both footways without a jump',()=>{
    const stairs=w.deckProfiles.get(span)?.stairs
    assert.ok(stairs?.inset)
    for(const [start,finish] of [stairs.flights,[...stairs.flights].reverse()]){
      const p=new Player(w)
      p.y=start.base
      const count=Math.ceil(Math.hypot(start.toe[0]-finish.toe[0],start.toe[1]-finish.toe[1])*10)
      for(let i=0;i<=count;i++){
        const x=start.toe[0]+(finish.toe[0]-start.toe[0])*i/count,z=start.toe[1]+(finish.toe[1]-start.toe[1])*i/count
        assert.ok(p.free(x,z,false,0,true),'blocked at '+[x,z])
        const y=w.ground(x,z,p.y)
        assert.ok(Math.abs(y-p.y)<.2,'step at '+[x,z,p.y,y])
        if(i===Math.floor(count/2))assert.ok(y-w.height(x,z)>7)
        p.y=y
      }
      assert.ok(Math.abs(p.y-finish.base)<.02)
    }
  })
  test('Kosmichna '+id+' clears the road, both walking directions and trolley wires',()=>{
    const hits=roadCrossings(city.roads,span)
    assert.equal(hits.length,id===214173266?2:1)
    const edge=w.near(...span.p[0]).edges.find(e=>e.r===span)!
    for(const {x,z,under,s} of hits){
      assert.ok(under.trolley)
      const [a,b]=span.p,u=(b[0]-a[0])/edge.len,v=(b[1]-a[1])/edge.len
      for(const side of [-1,1])for(const drive of [true,false]){
        const p=new Player(w),offset=side*(drive?under.w/4:under.w/2+.5)
        p.y=w.height(x,z)
        for(let i=-60;i<=60;i++){
          const X=x+offset*u-v*i*.1,Z=z+offset*v+u*i*.1
          assert.ok(p.free(X,Z,drive,Math.atan2(-v,-u),true),'blocked at '+[X,Z])
          p.y=w.ground(X,Z,p.y,drive)
          assert.equal(p.y,w.height(X,Z))
          if(Math.abs(i)<=25)assert.ok(w.deck(edge,(s+offset)/edge.len)-walkSlab-p.y>6.2)
        }
      }
    }
  })
}
