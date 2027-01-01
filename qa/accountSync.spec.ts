// Own process: the signed-in member is read once, when playerSave.ts loads.
import {test} from 'node:test'
import {deepEqual,equal} from 'node:assert/strict'

test('a dropped save retries the newest progress, reports a sustained outage once and recovers on reconnect',async()=>{
  const member='alice',data=new Map<string,string>()
  const delays:number[]=[]
  const events=Object.assign(new EventTarget(),{setTimeout:(_:unknown,ms:number)=>delays.push(ms)})
  const localStorage={
    getItem:(key:string)=>data.get(key)??null,
    setItem:(key:string,value:string)=>void data.set(key,value)
  }
  for(const [key,value] of Object.entries({
    __ZP_WIX_ACCOUNT__:true,window:events,document:events,sessionStorage:{getItem:()=>member},localStorage
  }))Object.defineProperty(globalThis,key,{configurable:true,value})
  const {playerStore,pendingKeys}=await import('../src/playerSave.ts')
  const {startSync}=await import('../src/accountSync.ts')
  const sent:unknown[]=[],warnings:unknown[]=[]
  let offline=true
  const flush=startSync(async change=>{
    sent.push(change)
    if(offline)throw new TypeError('connection lost')
  },error=>warnings.push(error))!
  playerStore.setItem('zp-album','["bridge"]')
  await flush()
  equal(warnings.length,0)
  equal(delays.at(-1),1500)
  playerStore.setItem('zp-album','["bridge","park"]')
  await flush()
  await flush()
  equal(warnings.length,1)
  equal(delays.at(-1),15000)
  equal(pendingKeys(member).has('zp-album'),true)
  offline=false
  events.dispatchEvent(new Event('online'))
  await flush()
  equal(sent.length,4)
  deepEqual(sent.at(-1),{profile:{},progress:{'zp-album':'["bridge","park"]'}})
  equal(pendingKeys(member).size,0)
  offline=true
  playerStore.setItem('zp-nick','Мрія')
  await flush()
  equal(warnings.length,1)
  await flush()
  equal(warnings.length,2)
})
