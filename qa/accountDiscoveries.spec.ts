import assert from 'node:assert/strict'
import {test} from 'node:test'
import {experience,mergeProgress,readProgress,storeProgress} from '../src/accountProgress.ts'
import {diary,storageKey} from '../src/discover/diary.ts'

test('cloud diary keeps the first visit and a read story across devices and repeated imports',()=>{
  const laptop={[storageKey]:'{"dam":{"at":100},"tower":{"at":200,"read":true}}','zp-album':'["dam","yard"]'}
  const phone={[storageKey]:'{"dam":{"at":500,"read":true},"tower":{"at":80},"clock":{"at":600}}'}
  const both=mergeProgress(laptop,phone)
  assert.deepEqual(JSON.parse(both[storageKey]??'{}'),{
    dam:{at:100,read:true},tower:{at:80,read:true},clock:{at:600},
  })
  assert.deepEqual(mergeProgress(both,phone),both)
  assert.deepEqual(mergeProgress(phone,laptop),both)
  assert.equal(experience(both),40,'a camera stamp and a visit to the dam count once')
  assert.equal(experience(mergeProgress(both,{[storageKey]:'{'})),40)
})

test('legacy finds stay on the device until imported into one account',()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const data=new Map<string,string>()
  const storage={
    getItem:(key:string)=>data.get(key)??null,
    setItem:(key:string,value:string)=>void data.set(key,value),
  }
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})
  try{
    const guest=diary(()=>storage)
    guest.find('clock',10)
    guest.read('clock')
    assert.deepEqual(readProgress('alice'),{})
    storeProgress('alice',mergeProgress(readProgress('alice'),readProgress(null)))
    assert.deepEqual(readProgress('alice'),{[storageKey]:'{"clock":{"at":10,"read":true}}'})
    assert.deepEqual(readProgress('bob'),{})
    assert.deepEqual(readProgress(null),readProgress('alice'))
  }finally{
    if(old)Object.defineProperty(globalThis,'localStorage',old)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
})

test('already open diary accepts restored discoveries without submitting another save',()=>{
  let raw='{"clock":{"at":100,"read":true}}'
  const book=diary(()=>({getItem:()=>raw,setItem:()=>assert.fail('unexpected save')}))
  raw='{"clock":{"at":20},"tower":{"at":200}}'
  book.refresh()
  assert.deepEqual(book.entry('clock'),{at:20,read:true})
  assert.equal(book.find('tower',300),false)
})
