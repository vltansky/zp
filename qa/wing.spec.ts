import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import type {City,Point} from '../src/types.ts'
const city:City = JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const [view]=JSON.parse(readFileSync(new URL('cameras.json',import.meta.url),'utf8'))
test('the ivy photograph looks across the lane toward the school-facing loggia',()=>{
  const p=city.buildings.find(b=>b.id===138150860)!.p
  const [a,b]=[p[5],p[4]], d=Math.hypot(b[0]-a[0],b[1]-a[1])
  const u:Point=[(b[0]-a[0])/d,(b[1]-a[1])/d]
  const offset=(view.z-a[1])*u[0]-(view.x-a[0])*u[1]
  assert.ok(offset>3 && offset<9, 'the camera must stand outside the long wall')
  const dx=a[0]+u[0]*16.79-view.x,dz=a[1]+u[1]*16.79-view.z
  const bearing=Math.atan2(dx,-dz)-view.yaw
  assert.ok(bearing<-.08 && bearing>-.24, 'the arch is left of centre in the reference')
})
