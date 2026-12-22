import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'

test('background survey yields to input and preserves the synchronous collision and door indexes',async()=>{
  const source=readFileSync(new URL('../data/city.json',import.meta.url),'utf8')
  let turns=0
  const timer=setInterval(()=>turns++,1).unref()
  const background=await World.background(JSON.parse(source)).finally(()=>clearInterval(timer))
  assert.ok(turns>1)
  const snapshot=(world:World)=>({
    cells:[...world.cells].map(([id,c])=>[id,c.edges.length,c.walls.length,c.parked.length,c.walks.length,c.solids.length]),
    doors:[...world.doors].map(([b,list])=>[b.id,list])
  })
  assert.deepEqual(snapshot(background),snapshot(new World(JSON.parse(source))))
})

test('continuing the survey does not take priority over the next frame',async t=>{
  const {resumeLater}=await import('../src/startupWork.ts')
  const original=Object.getOwnPropertyDescriptor(globalThis,'scheduler')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'scheduler',original)
    else Reflect.deleteProperty(globalThis,'scheduler')
  })
  const calls:string[]=[]
  Object.defineProperty(globalThis,'scheduler',{configurable:true,value:{
    yield:async()=>calls.push('boosted'),
    postTask:async(run:()=>void,options:{priority:string})=>{calls.push(options.priority);run()}
  }})
  await resumeLater()
  assert.deepEqual(calls,['background'])
})

test('a busy starter cannot indefinitely starve full-city preparation',async t=>{
  const {resumeLater}=await import('../src/startupWork.ts')
  const original=Object.getOwnPropertyDescriptor(globalThis,'scheduler')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'scheduler',original)
    else Reflect.deleteProperty(globalThis,'scheduler')
  })
  let cancelled=0
  Object.defineProperty(globalThis,'scheduler',{configurable:true,value:{
    postTask:(_:()=>void,{signal}:{signal:AbortSignal})=>new Promise<void>((_,reject)=>{
      signal.addEventListener('abort',()=>{cancelled++;reject(signal.reason)},{once:true})
    })
  }})
  await resumeLater()
  assert.equal(cancelled,1)
})
