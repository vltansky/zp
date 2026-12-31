import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {AddressIndex,type AddressData} from '../src/addressSearch.ts'
import {inArea} from '../src/geography.ts'
import {surveyCity} from './surveyCity.ts'

test('Biriuk Square searches land in the park in front of Zavodskyi Palace',()=>{
  const data:AddressData=JSON.parse(readFileSync('data/addresses.json','utf8'))
  const search=new AddressIndex(data,surveyCity.places)
  const rows=data.landmarks.filter(([name])=>name.includes('Бірюка'))
  assert.equal(rows.length,1)
  const park=surveyCity.areas.find(a=>a.type==='park'&&inArea(4117,-4340,a))!
  for(const query of ['Сквер ім. О. Бірюка','сквер імені Олександра Бірюка','сквер Бірюка']){
    const hit=search.search(query,[2968,-4800])[0]
    assert.ok(hit&&inArea(...hit.p,park),query)
    assert.equal(hit.category,'landmark')
  }
  assert.equal(rows[0][5],'w790213441')
})
