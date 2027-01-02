import test from 'node:test'
import assert from 'node:assert/strict'
import {cityDistrict,districtCode} from '../src/cityDistrict.ts'
import outlines from '../data/cityDistricts.json' with {type:'json'}
import type {Point} from '../src/types.ts'
import {inside} from '../src/geography.ts'

test('street HUD resolves the period district at Diagonalna and across the city',()=>{
  const points=[
    [2688,-2467,'Заводський'],[3227,2024,'Олександрівський'],[5746,6098,'Комунарський'],
    [-956,-1034,'Дніпровський'],[36,-166,'Вознесенівський'],[-4343,3351,'Хортицький'],
    [5709,2111,'Шевченківський']
  ] as const
  assert.equal(points.length,outlines.length)
  for(const [x,z,name] of points){
    assert.equal(cityDistrict(x,z),name+' район')
    assert.equal((outlines as [number,Point[]][]).filter(([,ring])=>inside(x,z,ring)).length,1)
  }
  assert.equal(cityDistrict(1e6,1e6),undefined)
  assert.deepEqual(points.map(([x,z])=>districtCode(x,z)),['zav','ole','kom','dni','voz','kho','she'])
  assert.equal(districtCode(1e6,1e6),'out')
})
