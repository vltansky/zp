import {test} from 'node:test'
import assert from 'node:assert/strict'
import {RouteClock} from '../src/routeClock.ts'

test('first entry interpolates gate time, backtracking and cancellation do not save splits',()=>{
  const writes:string[]=[],messages:string[]=[]
  globalThis.localStorage={getItem:()=>'[1,0,2]',setItem:(key:string)=>writes.push(key)} as unknown as Storage
  const clock=new RouteClock('test',false,{x:300,z:0},[0,0],()=>{})
  const move=(x:number)=>clock.tick(1,{x,z:0},[0,0],text=>messages.push(text))
  for(const x of [210,190,250,180,120,80])assert.equal(move(x),false)
  assert.deepEqual(messages,['Ділянка 1/3 · 0:01,50','Ділянка 2/3 · 0:04,00'])
  assert.deepEqual(writes,[])
})

test('a direct jump to the finish preserves the clock without inventing sector records',()=>{
  const writes:string[]=[]
  globalThis.localStorage={getItem:()=>null,setItem:(key:string)=>writes.push(key)} as unknown as Storage
  const clock=new RouteClock('test',true,{x:300,z:0},[0,0],()=>{},14)
  assert.ok(clock.tick(60,{x:10,z:0},[0,0],text=>assert.match(text,/1:00/)))
  assert.deepEqual(writes,['zp-best-test'])
})
