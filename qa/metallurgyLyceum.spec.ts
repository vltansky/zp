import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {crossingId,crossingPoint,lyceum} from '../src/places/scenery/metallurgyPlan.ts'

const {world}=packedWorld
test('the vocational school entrance faces the approach from the tram across Perspektyvna',()=>{
  const b=world.city.buildings.find(b=>b.id===lyceum)!
  assert.equal(b.type,'school')
  assert.equal(b.levels,3)
  const [u,v]=b.p[1],[x,z]=b.p[2]
  const bearing=(x:number,z:number)=>Math.atan2(x-4774,-3658-z)*180/Math.PI+360
  assert.ok(bearing(u,v)>249&&bearing(x,z)<249)
  const [a,c]=crossingPoint
  const marks=world.near(a,c).crossings.filter(o=>Math.hypot(o.center[0]-a,o.center[1]-c)<4)
  assert.equal(marks.length,1)
  assert.equal(marks[0].id,crossingId)
  assert.equal(marks[0].paint,'zebra')
  assert.equal(marks[0].signs,false)
  const approach=[crossingPoint,[4651.9,-3589.02],[4648.15,-3587.4],[4640.7,-3584.34],[4630.45,-3579.58]]
  for(let i=1;i<approach.length;i++){
    const [x,z]=approach[i-1],[u,v]=approach[i]
    for(let j=0;j<=30;j++){
      const a=x+(u-x)*j/30,c=z+(v-z)*j/30
      assert.ok(!world.wall(a,c,.32),[a,c].toString())
    }
  }
})
