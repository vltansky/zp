import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {AddressIndex} from '../src/addressSearch.ts'
import {surveyCity} from './surveyCity.ts'

test('the service alias points to the whole building at Pavlokichkaska 25',()=>{
  const index=new AddressIndex(JSON.parse(readFileSync('data/addresses.json','utf8')),surveyCity.places)
  const address=index.search('Павлокічкаська 25')[0]
  assert.equal(address.category,'address')
  assert.deepEqual(address.p,[4085.7,-4216.7])
  for(const q of ['Хімчистка','Хімчистка на Павлокічкаській']){
    const hit=index.search(q)[0]
    assert.equal(hit.label,'Павлокічкаська, 25')
    assert.deepEqual(hit.p,address.p)
  }
})
