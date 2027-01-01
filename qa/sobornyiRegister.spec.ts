import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import test from 'node:test'
import {blocks,evidence,fronts,priorityGroup,reviewKey} from './sobornyiRegister.mjs'

const yards:{id:string;docs:string[];status:string;buildings:number[]}[]=
  JSON.parse(readFileSync(new URL('sobornyiYards.json',import.meta.url),'utf8'))

test('every home behind Соборний between ДніпроГЕС and Донцова is in exactly one yard',()=>{
  const listed=yards.flatMap(y=>y.buildings)
  assert.equal(new Set(listed).size,listed.length,'a building is listed twice')
  const known=new Set(listed)
  const homes=blocks().flat().filter(b=>b.home&&b.d<200)
  assert.ok(homes.length>200)
  assert.deepEqual(homes.filter(b=>!known.has(b.id)).map(b=>b.id),[])
})

test('each yard names an existing note and one of three statuses',()=>{
  for(const y of yards){
    assert.ok(['подтверждено','оценено','нет источника'].includes(y.status),y.id)
    for(const d of y.docs)assert.ok(existsSync(new URL('../docs/'+d,import.meta.url)),`${y.id}: ${d}`)
  }
})

test('a point mapped after 2016 is never evidence for a 2014–2016 sign',()=>{
  assert.equal(evidence({node:13432089252,name:'Рідні'},null)[0],'нет источника')
  assert.equal(evidence({node:1,name:'Eva'},{seen:'2016-12-04',name:''})[0],'оценено')
  assert.equal(evidence({node:1,name:'Eva'},{seen:'2016-12-04',name:'Eva'})[0],'подтверждено')
})

test('each of the 189 bays has a distinct key, including all 50 priority shops',()=>{
  const list=fronts()
  const keys=new Map(list.map(r=>[reviewKey(r),r]))
  assert.equal(keys.size,list.length)
  assert.equal(list.length,189)
  assert.equal(keys.get('47497960/804.9,81.6')?.name,'ALIBI')
  assert.equal(keys.get('47497952/14182662055')?.name,'Coffeelab')
  for(const [group,n] of [['pharmacy',13],['apelmon',1],['food',36]] as const)
    assert.equal(list.filter(r=>priorityGroup(r)===group).length,n,group)
  const reviews:Record<string,{name:string;note:string;accepted?:boolean}>=JSON.parse(
    readFileSync(new URL('sobornyiReviews.json',import.meta.url),'utf8'))
  for(const [key,review] of Object.entries(reviews)){
    assert.equal(keys.get(key)?.name,review.name,key)
    assert.ok(review.note.trim(),key)
    if(review.accepted!==undefined)assert.equal(typeof review.accepted,'boolean')
  }
})
