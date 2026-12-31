import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {platform} from '../src/platforms.ts'
import {snowRule} from '../src/snowCover.ts'
import {nearbyRoofs,rainRule,roofed} from '../src/snowShelter.ts'
import type {MapDetail} from '../src/mapDetail.ts'

test('every stop shelter in the city keeps the rain off its bench, not off its roof',()=>{
  const world=new World(JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')))
  const shelters=new Set<MapDetail>()
  for(const cell of world.cells.values())for(const r of cell.details)
    if((r.portal||r.shelterRoof||r.kind==='shelter'||r.kind==='bus_stop'&&r.stop?.shelter)&&!platform(r.id)?.opening)shelters.add(r)
  assert.ok(shelters.size>200,String(shelters.size))
  for(const r of shelters){
    const [x,z]=r.p[0],y=world.height(x,z)
    // Seen from across the pavement, so the roof has to win its place in the budget.
    nearbyRoofs(world.rooms,x+7,z+6,world)
    assert.ok(roofed(x,y+.012,z)&&roofed(x,y+1.5,z),r.id)
    assert.ok(!roofed(x,y+3,z),`${r.id}: above the roof`)
  }
})

test('the rain roof count never reaches the snow materials',()=>{
  rainRule.value[2]=3
  assert.deepEqual([...snowRule.value].map(v=>+v.toFixed(2)),[0,.55,0,0])
  rainRule.value[2]=0
})
