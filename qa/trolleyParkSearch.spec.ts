import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {AddressIndex} from '../src/addressSearch.ts'
import {surveyCity} from './surveyCity.ts'

test('the first trolleybus park aliases find the original company without redirecting park №2',()=>{
  const data=JSON.parse(readFileSync('data/addresses.json','utf8'))
  const index=new AddressIndex(data,surveyCity.places)
  const office=index.search('Запоріжелектротранс')[0]
  assert.equal(office.label,'Запоріжелектротранс')
  assert.deepEqual(office.p,[815.3,-1139.6])
  for(const q of ['Тролейбусний парк','Перший тролейбусний парк','Тролейбусний парк №1','Тролейбусне депо 1']){
    const hits=index.search(q)
    assert.equal(hits[0].label,office.label,q)
    assert.deepEqual(hits[0].target,office.target)
    assert.equal(hits.filter(h=>h.label===office.label).length,1)
  }
  for(const q of ['Тролейбусний парк №2','Тролейбусне депо 2']){
    assert.ok(index.search(q).every(h=>h.label!==office.label),q)
  }
})
