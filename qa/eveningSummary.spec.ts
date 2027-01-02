import assert from 'node:assert/strict'
import {test} from 'node:test'
import {byDistrict,checked,shortlist,withoutAuthor} from './eveningSummary.mjs'

const fair={id:'aaaaaaaa-1',text:'На Набережній з’явився ярмарок на День міста. Автор: Олег.',points:[[-617.6,1432.1]],photo:'/a.jpg'}
const stand={id:'bbbbbbbb-2',text:'На стадіоні «Титан» з’явилися 2 трибуни.',points:[[4384,-4478]],photo:'/b.jpg'}
const fix={id:'cccccccc-3',text:'Виправлено дрібну помилку з тінями.'}

test('the model chooses by number and never changes an entry',()=>{
  const pick=(n:number,name:string)=>({n,name})
  assert.deepEqual(checked({picks:[pick(2,'Трибуни «Титана» '),pick(1,'Ярмарок'),pick(2,'Інше'),pick(99,'Зайве')]},[fair,stand]),
    {picks:[stand.id,fair.id],names:{[stand.id]:'Трибуни «Титана»',[fair.id]:'Ярмарок'}})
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
