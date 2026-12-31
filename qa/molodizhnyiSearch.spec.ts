import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {AddressIndex} from '../src/addressSearch.ts'
import {surveyCity} from './surveyCity.ts'

test('the 2018 name finds the 2016 palace without conflating it with the Zavodskyi hall',()=>{
  const index=new AddressIndex(JSON.parse(readFileSync('data/addresses.json','utf8')),surveyCity.places)
  for(const q of ['Молодіжний','ЦКП Молодіжний','ПК Молодіжний','Центр культурних послуг Молодіжний']){
    const hits=index.search(q)
    const hit=q==='Молодіжний'?hits.find(h=>h.label.includes('Запоріжвогнетрив')):hits[0]
    assert.ok(hit,q)
    assert.deepEqual(hit.p,[2862.9,-5068.6],q)
    assert.match(hit.label,/Запоріжвогнетрив/)
  }
})
