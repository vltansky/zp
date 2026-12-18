import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,inArea} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {roofExhibits} from '../src/roofExhibits.ts'

test('The parked Mi-2 sits on the club roof and needs no street obstacle',()=>{
  const w=new World(JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')))
  const exhibits=roofExhibits(w)
  assert.equal(exhibits.length,1)
  const [{x,z,y,roof}]=exhibits
  assert.equal(roof.id,469058665)
  assert.ok(inArea(x,z,roof))
  assert.ok(w.wall(x,z,0))
  const {rise,levels,small}=buildingStyle(roof)
  const grade=roof.p.reduce((sum,p)=>sum+w.height(...p),0)/roof.p.length
  assert.ok(Math.abs(y-grade-rise*levels-(small?.14:.66))<.001)
  w.city.items=w.city.items.filter(i=>i.name!=='Мі-2')
  assert.equal(roofExhibits(w).length,0)
})
