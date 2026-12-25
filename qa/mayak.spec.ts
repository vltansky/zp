import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {World} from '../src/geography.ts'
import {pavedFronts,walls,shopfronts} from '../src/storefronts.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const house=city.buildings.find(b=>b.id===52501585)!
const wall=walls(house).find(w=>w.a===house.p[2])!
const at=(u:number,d:number):Point=>{
  const dx=(wall.end[0]-wall.a[0])/wall.length,dz=(wall.end[1]-wall.a[1])/wall.length
  return [wall.a[0]+dx*u-dz*d,wall.a[1]+dz*u+dx*d]
}

test('Mayakovsky cinema has one level landing at three doors, reached from the sloping pavement',()=>{
  const y=world.ground(...at(46.8,.8))
  assert.ok(y>world.height(...at(46.8,.8))+.65)
  for(const x of [43,46.8,50.6]){
    assert.ok(Math.abs(world.ground(...at(x,.8))-y)<.01)
    assert.ok(world.wall(...at(x,0),.28))
    let last=y
    for(let d=.8;d<=4;d+=.1){
      const p=at(x,d),h=world.ground(...p)
      assert.ok(!world.wall(...p,.28)&&Math.abs(h-last)<.13)
      last=h
    }
    assert.equal(world.ground(...at(x,4)),world.height(...at(x,4)))
  }
})
test('the cinema sits between existing stores on the avenue',()=>{
  const shops=shopfronts.get(house)!.get(wall.a)!
  const frontage=pavedFronts(house)!.get(wall.a)!
  // Dolce Vita opened after the target period. Its bay stays paved and unsigned.
  // The photographed 27 m EVA window replaces three shorter, later shop bays.
  // The meat shop there is mapped after 2016 and has no dated source either.
  assert.equal(shops.length,2)
  const eva=shops.find(s=>s.name==='EVA')!
  assert.equal(eva.width,27)
  assert.equal(frontage.length,5)
  assert.equal(frontage.find(s=>!s.name)?.source.type,'frontage')
  assert.ok(frontage.every(s=>Math.abs(s.center-46.8)>s.width/2+11))
})
