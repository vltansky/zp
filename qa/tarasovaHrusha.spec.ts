import assert from 'node:assert/strict'
import test from 'node:test'
import {centreRegions} from '../src/centre/plan.ts'
import {distance} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {clearParkPlanting} from '../src/parkWalks.ts'
import {pear,pearRegion,railHeight} from '../src/places/scenery/tarasovaHrushaPlan.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import {packedWorld} from './packedWorld.ts'

const {world:w}=packedWorld

test('the one named pear replaces the single survey crown near the tourism marker',()=>{
  const markers=w.city.items.filter(i=>i.type==='attraction'&&/груша/iu.test(i.name??''))
  assert.deepEqual(markers.map(i=>i.node),[12500874218])
  const pin=markers[0].p
  assert.ok(distance(pin,pear)<6.1)
  const peaks=[]
  // The tree sits on a page boundary.
  for(let j=17;j<=18;j++){
    for(const [x,z,h,d] of decodeCrowns(12,j,w.at(12,j).crowns??'')){
      if(distance(pin,[x,z])<25)peaks.push([x,z,h,d])
    }
  }
  assert.deepEqual(peaks,[[...pear,15,10]])
  assert.ok(clearParkPlanting(...pear))
  assert.equal(clearParkPlanting(...pin),false)
  assert.deepEqual(centreRegions.filter(r=>r.id==='tarasova-hrusha'),[pearRegion])
})

test('the rail can be climbed on every side, the trunk remains solid and the marker stays accessible',()=>{
  const hit=buildLandmarkObstacles(w.city),[x,z]=pear
  assert.ok(hit(x,z,.32,undefined,{top:0}))
  assert.ok(!hit(1578.24,2304.05,.32))
  for(const [a,b] of [[0,1],[1,0],[0,-1],[-1,0]]){
    assert.ok(!hit(x+2*a,z+2*b,.32))
    for(let t=-4;t<=4;t+=.5){
      const u=x+4*a+b*t,v=z+4*b-a*t,climb={top:0}
      assert.ok(hit(u,v,.32))
      assert.ok(!hit(u,v,.32,undefined,climb))
      assert.ok(Math.abs(climb.top-railHeight)<1e-5)
      assert.ok(!hit(u+a*2,v+b*2,1))
    }
  }
})
