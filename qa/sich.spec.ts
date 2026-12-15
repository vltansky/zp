import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {churchVolumes, peakHeight} from '../src/sich.ts'
import {inside} from '../src/geography.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
test('three log chambers follow the mapped church and the central cross reaches 22 metres',()=>{
  assert.equal(churchVolumes.length,3)
  const ring=city.buildings.find(b=>b.id===426011451)!.p
  const [left,right,main]=churchVolumes
  for(const {x,z,r} of churchVolumes){
    assert.ok(inside(x,z,ring))
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4
      assert.ok(inside(x+r*.85*Math.sin(angle),z+r*.85*Math.cos(angle),ring))
    }
  }
  assert.ok(left.x<main.x && main.x<right.x)
  assert.equal(peakHeight(main),22)
  assert.equal(peakHeight(left),peakHeight(right))
  assert.ok(peakHeight(left)<19)
})
