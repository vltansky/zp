import {test} from 'node:test'
import assert from 'node:assert/strict'
import {inArea} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {roofExhibits} from '../src/roofExhibits.ts'
import {surveyWorld} from './surveyWorld.ts'

test('The parked Mi-2 sits on the club roof and needs no street obstacle',()=>{
  const w=surveyWorld.world
  const exhibits=roofExhibits(w)
  assert.equal(exhibits.length,1)
  const [{x,z,y,roof}]=exhibits
  assert.equal(roof.id,469058665)
  assert.ok(inArea(x,z,roof))
  assert.ok(w.wall(x,z,0))
  const {rise,levels,small}=buildingStyle(roof)
  const grade=roof.p.reduce((sum,p)=>sum+w.height(...p),0)/roof.p.length
  assert.ok(Math.abs(y-grade-rise*levels-(small?.14:.66))<.001)
  const without=Object.assign(Object.create(w),{city:{...w.city,items:w.city.items.filter(i=>i.name!=='Мі-2')}})
  assert.equal(roofExhibits(without).length,0)
})
