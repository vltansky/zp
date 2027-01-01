// Own process: the tab's Wix save scope is selected at module initialization.
import {deepEqual,equal,throws} from 'node:assert/strict'
import {test} from 'node:test'

test('home is scoped, survives offline edits and clears, and reuses the startup session once',async()=>{
  const data=new Map<string,string>(),member='alice'
  const cloud={p:[13,15],target:[22,16]},guest={p:[3,5],target:[8,5]}
  const localStorage={
    getItem:(key:string)=>data.get(key)??null,
    setItem:(key:string,value:string)=>void data.set(key,value),
  }
  const sessionStorage={getItem:()=>member}
  const events=Object.assign(new EventTarget(),{setTimeout:()=>0})
  const place={kind:'place',id:'festival'}
  let body:unknown={member,profile:{home:cloud,spawn:place}},calls=0
  const request=async(path:string,opts:RequestInit)=>{
    calls++
    equal(path,'/api/zp/account/session')
    equal(new Headers(opts.headers).get('x-zp-member'),member)
    return Response.json(body)
  }
  for(const [key,value] of Object.entries({
    __ZP_WIX_ACCOUNT__:true,__ZP_WIX_HOSTED__:true,window:events,document:events,
    sessionStorage,localStorage,fetch:request,
  }))Object.defineProperty(globalThis,key,{configurable:true,value})
  const {saveHome,savedHome,initialSpawn,takeOpeningSession,hasHomeScope,restoreHome}=await import('../src/homeSave.ts')
  const {homeKey,readSave,writeSave}=await import('../src/playerSave.ts')
  const {startSync}=await import('../src/accountSync.ts')
  writeSave(homeKey,JSON.stringify(guest),null)
  equal(savedHome(),undefined)
  equal(hasHomeScope(),true)
  deepEqual(await initialSpawn(),{home:cloud,choice:place})
  deepEqual(await initialSpawn(),{home:cloud,choice:place})
  deepEqual(await takeOpeningSession(),body)
  equal(takeOpeningSession(),undefined)
  equal(calls,1)
  body={member}
  deepEqual(await initialSpawn(),{home:cloud,choice:place}, "identity alone cannot clear a local save")
  takeOpeningSession()
  throws(()=>saveHome({p:[0,0],target:[0,0]}))
  saveHome({p:[25,15],target:[26,16]})
  restoreHome(member,cloud)
  deepEqual(savedHome()?.p,[25,15])
  const sent:unknown[]=[]
  const flush=startSync(async change=>{sent.push(change)},error=>{throw error})!
  await flush()
  deepEqual(sent,[{profile:{home:{p:[25,15],target:[26,16]}}}])
  saveHome(null)
  restoreHome(member,cloud)
  equal(savedHome(),undefined)
  await flush()
  deepEqual(sent[1],{profile:{home:null}})
  restoreHome(member,cloud)
  deepEqual(savedHome(),cloud)
  restoreHome(member,undefined)
  equal(savedHome(),undefined)
  deepEqual(JSON.parse(readSave(homeKey,null)!),guest)
  const {saveSpawnChoice,restoreSpawnChoice,savedSpawnChoice}=await import('../src/spawnChoice.ts')
  saveSpawnChoice({kind:'random'})
  restoreSpawnChoice(member,place)
  deepEqual(savedSpawnChoice(),{kind:'random'})
  await flush()
  deepEqual(sent[2],{profile:{spawn:{kind:'random'}}})
  saveSpawnChoice(null)
  restoreSpawnChoice(member,place)
  equal(savedSpawnChoice(),undefined)
  await flush()
  deepEqual(sent[3],{profile:{spawn:null}})
  restoreSpawnChoice(member,place)
  body={member:'bob',profile:{home:cloud}}
  deepEqual(await initialSpawn(),{})
  equal(savedHome(),undefined)
})
