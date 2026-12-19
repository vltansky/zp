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
