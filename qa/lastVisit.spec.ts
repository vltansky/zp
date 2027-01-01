// Own process: the signed-in member is read once, when playerSave.ts loads.
import {test} from 'node:test'
import {deepEqual,equal} from 'node:assert/strict'

const data=new Map<string,string>()
for(const [key,value] of Object.entries({
  __ZP_WIX_ACCOUNT__:true,window:new EventTarget(),sessionStorage:{getItem:()=>'alice'},
  localStorage:{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>void data.set(k,v)}
}))Object.defineProperty(globalThis,key,{configurable:true,value})
const {visitOf,visitKey,savedVisit,saveVisit,restoreVisit}=await import('../src/lastVisit.ts')
const {pendingKeys}=await import('../src/playerSave.ts')

const car={p:[10,-20] as [number,number],yaw:1,foot:false,season:'winter' as const,weather:'Rain',hour:15.75,car:'Daewoo Lanos'}
const mine='zp-member:alice:'+visitKey

test('only a whole and known visit is accepted, extra fields are dropped',()=>{
  deepEqual(visitOf({...car,recent:['Daewoo Lanos',7],label:'private'}),{...car,recent:['Daewoo Lanos']})
  for(const broken of [null,[],{...car,p:[NaN,1]},{...car,p:[1]},{...car,hour:24},{...car,season:'spring'},{...car,weather:'Hail'},{...car,car:''}])
    equal(visitOf(broken),undefined)
  equal(visitOf({...car,ride:'rocket',recent:[]})!.ride,undefined)
})

test('recent vehicles keep the last one first, without repeats and no more than six',()=>{
  for(const name of ['a','b','c','d','e','f','g','c'])saveVisit({...car,car:name},false)
  saveVisit({...car,car:'c',ride:'stork'},false)
  deepEqual(savedVisit()!.recent,['stork','c','g','f','e','d'])
  equal(pendingKeys('alice').has(visitKey),false)
  saveVisit(car,true)
  equal(pendingKeys('alice').has(visitKey),true)
  data.clear()
})

test('the account fills an empty device only, and comes before a guest who played here',()=>{
  const guest={...car,car:'guest',recent:[]},cloud={...car,car:'cloud',recent:[]}
  data.set(visitKey,JSON.stringify(guest))
  equal(savedVisit()!.car,'guest')
  restoreVisit('alice',{broken:true})
  equal(data.has(mine),false)
  restoreVisit('alice',cloud)
  equal(savedVisit()!.car,'cloud')
  restoreVisit('alice',{...cloud,car:'older'})
  equal(savedVisit()!.car,'cloud')
})
