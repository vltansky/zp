import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {survey} from './corridors.mjs'

const {roads,buildings}=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const photos=JSON.parse(readFileSync(new URL('./periodPhotos.json',import.meta.url),'utf8'))
const {sections,views}=survey(roads,photos)

test('each named avenue edge, including Damba and the 2024 rename, belongs to one survey section',()=>{
  const expected=new Set<string>()
  for(const {id,name,p} of roads)if(/Соборний|бульвар Шевченка|проспект Маяковського|бульвар Марії Примаченко|Вознесенівський узвіз/.test(name)){
    for(let i=1;i<p.length;i++)expected.add(id+'/'+i)
  }
  assert.ok(expected.size>200)
  for(const section of sections){
    assert.ok(section.stations.length>0)
    assert.ok(section.length/section.stations.length<=128)
    for(let i=section.start+1;i<=section.end;i++)assert.ok(expected.delete(section.way+'/'+i),section.id)
    for(const {left,right} of section.stations){
      const bearing=(url:string)=>Number(new URL(url).searchParams.get('panorama[direction]')!.split(',')[0])
      assert.equal(Math.abs(bearing(left)-bearing(right)),180)
    }
  }
  assert.equal(expected.size,0)
  const on=(way:number)=>sections.filter(s=>s.way===way)
  assert.ok(on(36771912).length>=8,'split the boulevard at every named junction')
  assert.ok(on(1012112835).some(s=>s.to.includes('вулиця Леоніда Жаботинського')))
  assert.equal(on(49038316)[0].corridor,'mayakovsky')
  assert.equal(on(1012112829)[0].corridor,'mayakovsky')
  assert.equal(on(23549514)[0].corridor,'sobornyi')
})

test('only dated cameras qualify, and facing the opposite side is a different observation',()=>{
  const find=(id:string)=>views.find(v=>v.id===id)
  assert.equal(find('dumka').building,680080215)
  assert.equal(find('clock171').building,92417267)
  assert.equal(find('clock171').section,find('dumka').section)
  assert.notEqual(find('clock171').side,find('dumka').side)
  assert.ok(find('joint192').section)
  assert.ok(find('shevchenko14').section)
  assert.ok(find('mayakovsky5').section)
  assert.equal(find('block51').section,null,'the square is not the avenue')
  const photo=photos.find(p=>p.id==='dumka')
  assert.equal(survey(roads,[{...photo,captured:'2017'}]).views.length,0)
  const journal=readFileSync(new URL('../docs/verge-panorama.md',import.meta.url),'utf8')
  for(const {building,x,z,yaw,source} of views){
    assert.ok(journal.includes(source),source)
    const b=buildings.find(b=>b.id===building)
    assert.ok(b?.p.some(([u,v])=>{
      const forward=(u-x)*Math.sin(yaw)-(v-z)*Math.cos(yaw)
      const across=(u-x)*Math.cos(yaw)+(v-z)*Math.sin(yaw)
      return forward>0&&forward<120&&Math.abs(across)<1.32*forward
    }),'outside the 106° field of view: '+building)
  }
})
