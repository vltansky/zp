import assert from 'node:assert/strict'
import test from 'node:test'
import {footPaths} from '../src/footPaths.ts'
import {distance,nearest} from '../src/geography.ts'
import {packedWorld} from './packedWorld.ts'

test('the walk at Avramenka 16 keeps a planted strip on the left of the lane',()=>{
  const {world}=packedWorld
  const [walk,...other]=world.city.roads.filter(r=>r.id===-132637283)
  assert.equal(other.length,0)
  const lane=world.city.roads.find(r=>r.id===132637283)!
  const edges=footPaths(world,[9244,-315],65).filter(e=>e.r===walk)
  assert.equal(edges.length,walk.p.length-1)
  for(const {a,b,len} of edges){
    for(let i=0;i<=len;i+=.5){
      const x=a[0]+(b[0]-a[0])*i/len,z=a[1]+(b[1]-a[1])*i/len
      assert.ok(!world.wall(x,z,walk.w/2),x+','+z)
      assert.ok(!world.wet(x,z))
      if(x<9211||x>9276)continue
      const p=nearest(x,z,lane.p[1],lane.p[2])
      const gap=distance([x,z],p)-(lane.w+walk.w)/2
      assert.ok(x<p[0]&&z<p[1]&&gap>1&&gap<1.6)
    }
  }
})
