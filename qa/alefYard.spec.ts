import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inArea,size,World} from '../src/geography.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const areaAt=(type:string,p:Point)=>world.at(Math.floor(p[0]/size),Math.floor(p[1]/size)).areas.some(a=>a.type===type&&inArea(...p,a))

test('Alef rear grounds keep the planted arc and open sports field separate from the approaches',()=>{
  for(const p of [[890,943],[911,954]] as Point[]){
    assert.ok(areaAt('pitch',p),String(p))
    assert.ok(!areaAt('flowerbed',p),String(p))
  }
  assert.ok(areaAt('flowerbed',[918.6,989]))
  for(const p of [[903,974],[916,977],[924,981],[920.7,986.2],[932,976],[928,968.2]] as Point[]){
    assert.ok(areaAt('pedestrian',p),String(p))
    assert.ok(!areaAt('flowerbed',p),String(p))
    assert.ok(!world.wall(...p,.93),String(p))
  }
  assert.ok(!areaAt('pedestrian',[935.3,965]),'adjacent wing footprint')
  assert.ok(!areaAt('flowerbed',[953,1024]),'boulevard lawn')
})

test('Alef side yard reaches No. 12 without paving the boulevard or the next house',()=>{
  assert.ok(areaAt('pedestrian',[980,978]))
  assert.ok(areaAt('pedestrian',[989,962]))
  assert.ok(!areaAt('pedestrian',[994,955]))
  for(const d of [4.8,6,8.9]){
    assert.ok(world.wall(929.14+.616*100.62+.788*d,1037.22-.788*100.62+.616*d,.32))
  }
  assert.ok(!world.wall(929.14+.616*100.62+.788*11,1037.22-.788*100.62+.616*11,.32))
})

test('Alef parking follows the service lane without reaching the school or boulevard',()=>{
  for(const p of [[907,1038],[896,1029],[912,1042]] as Point[]){
    assert.ok(areaAt('parking',p),String(p))
    assert.ok(!world.wall(...p,.4),String(p))
  }
  for(const p of [[929,1037],[932,1048],[904,1056],[890,1012]] as Point[])assert.ok(!areaAt('parking',p),String(p))
})
