import {addressOutlines,addressStoreys,surveyAddresses} from '../src/surveyAddresses.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {surveyObservations as seen} from './surveyObservations.mjs'
import {packedWorld} from './packedWorld.ts'
import {streetPlan} from '../src/streetProfile.ts'
import {observations,surveyHouses,compareHouse} from '../src/surveyBuildings.ts'

const w=packedWorld.world
const houses=surveyHouses(w.city.buildings,JSON.parse(readFileSync('data/addresses.json','utf8')))

test('Inspection targets preserve capture year, uncertain readings and occlusions',()=>{
  assert.deepEqual(houses.map(h=>h.way).sort(),[...new Set(seen.map(o=>o.way))].sort())
  for(const o of seen){
    const fact=observations(o.way)
    assert.equal(fact[o.fact],o.value,o.way+' '+o.fact)
    assert.equal(fact.captured,o.captured)
    if(o.fact==='levels')assert.equal(fact.uncertain,o.sure===false)
  }
  assert.equal(houses.find(h=>h.way===60908530)?.name,'Головпоштамт')
  assert.ok(houses.find(h=>h.way===143232568)?.name.includes('Яценка, 14-А'))
})

test('Each inspection target has a visible pin, its own footprint and exactly its recorded rows',()=>{
  for(const h of houses){
    const plan=streetPlan(w,h),[x,y]=plan.project(h.p)
    assert.ok(Math.abs(x-plan.middle)<=190&&y>=-137&&y<=155,h.name)
    const b=plan.buildings.find(b=>b.id===h.way)
    assert.ok(b,h.id)
    const record=compareHouse(b)
    const rows=seen.filter(o=>o.way===h.way)
    assert.equal(record.rows.length,rows.length)
    assert.equal(record.estimated,rows.some(o=>o.sure===false||o.value===null))
    for(const [,observed,drawn] of record.rows){
      assert.ok(drawn&&drawn!=='undefined')
      if(!record.estimated)assert.equal(drawn,observed,h.name)
    }
  }
})

test('Survey links distinguish index points, relations and building ways even at identical coordinates',()=>{
  const data=JSON.parse(readFileSync('data/addresses.json','utf8'))
  const {byId,search}=surveyAddresses(data)
  assert.equal(byId.size,data.addresses.length)
  for(const [s,no,x,z,ref,guess] of data.addresses){
    const hit=byId.get('a'+ref)!
    assert.ok(search(hit.name).some(r=>r.place===hit&&!r.nearby),ref+' '+hit.name)
    assert.equal(hit.name,data.streets[s][0]+', '+no)
    assert.equal(!!hit.note,!!guess)
    assert.deepEqual(hit.p,[x,z])
    assert.equal(hit.street,data.streets[s][0])
    assert.equal(hit.number,no)
    assert.equal(hit.source,({n:'node',w:'way',r:'relation'} as Record<string,string>)[ref[0]]+'/'+ref.slice(1))
  }
  assert.equal(search('Соборний 144')[0].place.id,'an5692365490')
  assert.equal(search('Соборний 146')[0].place.id,'aw1498754240')
  assert.equal(search('Sobornyi 164')[0].place.source,'relation/2852676')
  assert.equal(search('Яценка 14-А')[0].place.id,'aw143232568')
  assert.equal(search('Соборний 110-А')[0].place.id,'aw506983650')
  assert.equal(search('Запорізька 110-А')[0].place.id,'aw60905919')
  assert.ok(search('Соборний 36')[0].place.note)
  const nearby=search('Соборний 9999')
  assert.ok(nearby.length&&nearby.every(r=>r.nearby))
  assert.deepEqual(search('Соборний'),[])
})

test('A side street never takes the place of a nearby matching avenue, and multipart addresses retain every shell',()=>{
  const {byId}=surveyAddresses(JSON.parse(readFileSync('data/addresses.json','utf8')))
  for(const [ref,count] of [['ar2852676',1],['aw506983650',1],['an5692365490',0],['ar11736295',2]] as const){
    const address=byId.get(ref)!
    const plan=streetPlan(w,address,address.street)
    if(ref!=='ar11736295')assert.equal(plan.road.name,address.street)
    assert.equal(addressOutlines(address,plan.buildings).length,count,ref)
  }
})

test('Separate map omissions, model estimates and authored floor corrections',()=>{
  const {search}=surveyAddresses(JSON.parse(readFileSync('data/addresses.json','utf8')))
  const inspect=(name:string)=>addressStoreys(addressOutlines(search(name)[0].place,w.city.buildings))
  assert.deepEqual(inspect('Автобусна 17'),{input:'1',model:'3',differs:true,estimated:true})
  assert.deepEqual(inspect('Соборний 177'),{input:'3',model:'5',differs:true,estimated:false})
  assert.deepEqual(inspect('Республіканська 88'),{input:'9',model:'5',differs:true,estimated:false})
  assert.deepEqual(inspect('Українська 37'),{input:'14',model:'12',differs:true,estimated:false})
  // Two different streets have a Шкільна 6. Follow the junction tower.
  const tower=search('Шкільна 6').find(r=>r.place.id==='aw154244035')!.place
  assert.deepEqual(addressStoreys(addressOutlines(tower,w.city.buildings)),{input:'не вказано',model:'12',differs:false,estimated:false})
  assert.deepEqual(inspect('Парковий 11'),{input:'5',model:'4',differs:true,estimated:false})
  assert.equal(addressStoreys([{id:1,p:[[0,0],[4,0],[4,8],[0,8]],type:'house'}]).input,'не вказано')
})
