import assert from 'node:assert/strict'
import {test} from 'node:test'
import {byDistrict,checked,grounded,shortlist,withoutAuthor} from './eveningSummary.mjs'

const fair={id:'aaaaaaaa-1',text:'На Набережній з’явився ярмарок на День міста. Автор: Олег.',points:[[-617.6,1432.1]],photo:'/a.jpg'}
const stand={id:'bbbbbbbb-2',text:'На стадіоні «Титан» з’явилися 2 трибуни.',points:[[4384,-4478]],photo:'/b.jpg'}
const fix={id:'cccccccc-3',text:'Виправлено дрібну помилку з тінями.'}

test('the model chooses by number and never changes an entry',()=>{
  const {picks,lead}=checked({picks:[2,1,2,99],lead:'На Набережній ярмарок, на «Титані" 2 трибуни.'},[fair,stand])
  assert.deepEqual(picks,[stand.id,fair.id])
  assert.equal(lead,'На Набережній ярмарок, на «Титані» 2 трибуни.')
})

test('a lead with an invented name, number, link or Russian letter is left out',()=>{
  for(const lead of ['На Хортиці з’явився ярмарок.','На Набережній 5 трибун.','Ярмарок: https://x.test','Ярмарок на Набережной открыт, смотрите вы','','Автор Олег відкрив ярмарок.'])
    assert.equal(checked({picks:[1,2],lead},[fair,stand]).lead,undefined,lead)
  assert.ok(grounded('Ярмарок на Набережній.',fair.text,160))
})

test('visible and new things come before fixes, nicknames stay out of the model',()=>{
  assert.deepEqual(shortlist([fix,stand,fair],2).map((e:{id:string})=>e.id),[fair.id,stand.id])
  assert.equal(withoutAuthor(fair.text),'На Набережній з’явився ярмарок на День міста.')
})

test('changes with a map point are grouped by district',()=>{
  const groups=byDistrict([fair,stand,fix]) as Record<string,string[]>
  assert.deepEqual(Object.values(groups).flat().sort(),['aaaaaaaa','bbbbbbbb'])
  assert.ok(Object.keys(groups).every(name=>/ район$/.test(name)),Object.keys(groups).join())
})
