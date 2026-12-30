import assert from 'node:assert/strict'
import {test} from 'node:test'
import {markSpots} from '../src/discover/marks.ts'
import {discoveries} from '../src/discover/places.ts'
import {shape} from '../src/controlIcons.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld
test('a sign stands beside every place, on open ground',()=>{
  for(const d of discoveries){
    const spots=markSpots(world,d.at)
    assert.ok(spots.length,d.id+' has no sign')
    assert.ok(shape(d.kind),d.id)
    for(const [x,z] of spots){
      assert.ok(!world.wall(x,z,.4)&&!world.wet(x,z),d.id+' has its sign in a wall or in water')
      const away=Math.min(...d.at.map(p=>Math.hypot(p[0]-x,p[1]-z)))
      assert.ok(away<=Math.max(d.reach,80),d.id+' has its sign '+Math.round(away)+' m away')
    }
  }
})
