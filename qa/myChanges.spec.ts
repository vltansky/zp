// Own process: the signed-in member is read once, when playerSave.ts loads.
import {test} from 'node:test'
import {deepEqual,equal} from 'node:assert/strict'

const data=new Map<string,string>()
for(const [key,value] of Object.entries({
  __ZP_WIX_ACCOUNT__:true,window:new EventTarget(),sessionStorage:{getItem:()=>'alice'},
  localStorage:{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>void data.set(k,v)}
}))Object.defineProperty(globalThis,key,{configurable:true,value})
const {changesKey,changesOf,markSeen,rememberChange,restoreChanges,savedChanges}=await import('../src/myChanges.ts')
const {pendingKeys}=await import('../src/playerSave.ts')
const change=(n:number)=>({r:String(n).padStart(64,'0'),t:'Лавка '+n,at:n})

test('only whole changes are kept, newest first and no more than twenty',()=>{
  deepEqual(changesOf([{...change(1),p:[1,'x'],extra:1},null,{r:'x',t:'',at:1},change(2)]),[change(2),change(1)])
  equal(changesOf(Array.from({length:30},(_,i)=>change(i))).length,20)
  deepEqual(changesOf('x'),[])
})

test('a guest\'s change, this device and the account join, and a told change stays told',()=>{
  data.set(changesKey,JSON.stringify([change(1)]))
  rememberChange(change(2))
  deepEqual(savedChanges(),[change(2),change(1)])
  equal(pendingKeys('alice').has(changesKey),true)
  markSeen(change(2).r)
  restoreChanges('alice',[change(2),{...change(3),seen:true}])
  deepEqual(savedChanges(),[{...change(3),seen:true},{...change(2),seen:true},change(1)])
  restoreChanges('alice',undefined)
  equal(savedChanges().length,3)
})
