import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {surveyCity} from './surveyCity.ts'

// docs/city-review.md claims "Модель <id>" for objects with dedicated geometry
// and keeps the whole place-of-worship class listed. Both drift silently when
// data/city.json or src/ change, so the claims are checked against them here.
const review=readFileSync('docs/city-review.md','utf8')
const source=readdirSync('src',{recursive:true,encoding:'utf8'}).filter(f=>f.endsWith('.ts'))
  .map(f=>readFileSync(`src/${f}`,'utf8')).join('\n')
const inSource=(id:number)=>new RegExp(`\\b${id}\\b`).test(source)

test('every "Модель" id in city-review is referenced from src',()=>{
  const ids=[...review.matchAll(/Модель ((?:\d{5,}(?:, )?)+)/g)].flatMap(m=>m[1].split(', ').map(Number))
  assert.ok(ids.length>20)
  assert.deepEqual(ids.filter(id=>!inSource(id)),[],'city-review says Модель but no src file names the id')
})

test('every place of worship in city.json is listed in city-review with its model state',()=>{
  const {buildings}=surveyCity as {buildings:{id:number;type:string;amenity?:string}[]}
  const worship=new Set(['church','chapel','cathedral','religious','mosque','synagogue','temple','kingdom_hall'])
  const expected=buildings.filter(b=>b.amenity==='place_of_worship'||worship.has(b.type)).map(b=>b.id).sort((a,b)=>a-b)
  const section=review.split('## Храмы и молитвенные дома')[1]?.split('\n## ')[0]
  assert.ok(section,'docs/city-review.md lost its "Храмы и молитвенные дома" section')
  const rows=[...section.matchAll(/^\| (\d+) \|.*\| (Модель|Карта[^|]*) \|$/gm)]
  assert.deepEqual(rows.map(r=>Number(r[1])).sort((a,b)=>a-b),expected,'add or drop rows so the table matches city.json')
  for(const [,id,state] of rows)assert.equal(state==='Модель',inSource(Number(id)),`${id}: state column disagrees with src`)
})
