// Own process: saves and the account are chosen when the module loads.
// A busy site must not fill the screen with messages (#797): the save stays in
// this browser, goes again later and later, and the player hears about it once.
import {test} from 'node:test'
import {equal,deepEqual,ok} from 'node:assert/strict'

test('an hour without the site costs one message and few requests',async t=>{
  const shelf=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k)}}
  const events=Object.assign(new EventTarget(),{setTimeout:globalThis.setTimeout.bind(globalThis)})
  const sessionStorage=shelf()
  sessionStorage.setItem('zp-wix-player','alice')
  for(const [key,value] of Object.entries({__ZP_WIX_ACCOUNT__:true,window:events,document:events,sessionStorage,localStorage:shelf()}))
    Object.defineProperty(globalThis,key,{configurable:true,value})
  t.mock.timers.enable({apis:['setTimeout']})
  let now=0
  t.mock.method(performance,'now',()=>now)
  Object.assign(events,{setTimeout:globalThis.setTimeout})
  const pass=async(seconds:number)=>{
    for(let i=0;i<seconds*10;i++){now+=100;t.mock.timers.tick(100);for(let k=0;k<6;k++)await Promise.resolve()}
  }
  const {startSync,RefusedSave}=await import('../src/accountSync.ts')
  const {playerStore,pendingKeys}=await import('../src/playerSave.ts')
  let answer:Error|undefined
  const sent:number[]=[],told:unknown[]=[]
  startSync(async()=>{sent.push(now);if(answer)throw answer},error=>{told.push(error)})

  playerStore.setItem('zp-nick','Аліса')
  await pass(2)
  equal(sent.length,1)
  equal(pendingKeys('alice').size,0,'acknowledged')

  // One lost request stays between the browser and the site.
  answer=new RefusedSave(502)
  playerStore.setItem('zp-nick','Оля')
  await pass(2)
  equal(sent.length,2)
  answer=undefined
  await pass(10)
  equal(sent.length,3)
  deepEqual(told,[])
  equal(pendingKeys('alice').size,0)

  // An hour without the site: one message, a handful of attempts, nothing lost.
  answer=new RefusedSave(502)
  playerStore.setItem('zp-finds','{}')
  for(let i=0;i<60;i++){playerStore.setItem('zp-stats','[]');await pass(60)}
  equal(told.length,1)
  ok(sent.length<30,`${sent.length} attempts`)
  ok(pendingKeys('alice').has('zp-finds'))
  answer=undefined
  await pass(400)
  equal(pendingKeys('alice').size,0)

  // Play time alone does not ask twice a minute.
  const before=sent.length
  for(let i=0;i<20;i++){playerStore.setItem('zp-stats','['+i+']');await pass(30)}
  ok(sent.length-before<=5,`${sent.length-before} saves in ten minutes`)

  // A finished sign-in will not fix itself, so it is said at once.
  answer=new RefusedSave(401)
  playerStore.setItem('zp-nick','Ірина')
  await pass(2)
  equal(told.length,2)
  await pass(60)
  equal(told.length,2)
})
