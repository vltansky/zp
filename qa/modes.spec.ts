import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {Modes} from '../relay/modes/index.js'
import {arenaCentre} from '../src/arenaPlan.ts'
import {decode} from '../src/cityWire.ts'
import {modeIds,modes,readAsk} from '../src/modes/list.ts'
import type {Status} from '../src/modes/wire.ts'
import {park,setup,type Socket} from './rallyCity.ts'

// What every mode gets from the shared base. What football and the snow fight do
// with it is in their own specs.
const all=modeIds.map(id=>`&${id}=1`).join('')
const ask=(s:Socket,id:string,act:string)=>s.say({type:id+'-request',act})
const status=(s:Socket,id:string)=>(s.last(id)??(s.welcome as unknown as Record<string,Status>)[id]) as unknown as Status

test('every mode of the list runs on the relay, and has its two sides in one folder',()=>{
  const city=new Modes({peers:new Map()} as never)
  assert.deepEqual([...city.hosts.keys()].sort(),[...modeIds].sort())
  const pages=readFileSync('src/modes/pages.ts','utf8')
  for(const id of modeIds){
    // A dash parts the name from the kind of a message.
    assert.match(id,/^[a-z]+$/)
    const [,dir]=new RegExp(`${id}:\\(\\)=>import\\('\\.\\./(\\w+)/page\\.ts'\\)`).exec(pages)??[]
    assert.ok(dir&&existsSync(`src/${dir}/server.ts`),id+' has src/<mode>/page.ts and server.ts')
  }
})
test('a mode is played from sign-up to the first states without a word about it in the city',t=>{
  for(const id of modeIds){
    const city=setup(t),a=city.join(`&${id}=1`),fan=city.join(`&${id}=1`),old=city.join()
    park(fan,arenaCentre[0]-36,arenaCentre[1],{model:-1});park(old,arenaCentre[0]-36,arenaCentre[1],{model:-1})
    assert.equal(status(a,id).phase,'idle')
    ask(a,id,'join');city.run(60_500)
    assert.equal(status(a,id).phase,'playing')
    const row=[1,3,...modes[id].row.map(()=>0)]
    a.say({type:id+'-input',i:row});city.run(500)
    const mine=a.last(id+'-tick') as unknown as {a:number[]}
    assert.equal(mine.a[0],1,id+' answers the stick')
    assert.ok(fan.count(id+'-tick')>2);assert.equal((fan.last(id+'-tick') as unknown as {a?:number[]}).a,undefined)
    assert.equal(old.got.filter(e=>e.type.startsWith(id)).length,0,'a page that did not ask hears nothing')
  }
})
test('one venue has one mode at a time, and the other opens again afterwards',t=>{
  const city=setup(t),[first,second]=modeIds,a=city.join(all),b=city.join(all),c=city.join(all)
  ask(a,first,'join');city.run(600)
  assert.equal(status(b,second).taken,first,'the page knows why it cannot sign up')
  ask(b,second,'join')
  assert.equal(status(b,second).queue,undefined);assert.equal(status(b,second).phase,'idle')
  ask(a,first,'leave');city.run(600)
  assert.equal(status(b,second).taken,undefined)
  ask(b,second,'join')
  assert.equal(status(b,second).phase,'gathering');city.run(600);assert.equal(status(c,first).taken,second)
})
test('the names of modes never fall on another message of the city, and foreign shapes are refused',()=>{
  for(const id of modeIds){
    assert.equal(decode(`{"type":"${id}"}`),null);assert.equal(decode(`{"type":"${id}-tick"}`),null)
    const row=[5,3,...modes[id].row.map(([,b])=>b)]
    assert.deepEqual(readAsk({type:id+'-input',i:row}),{type:id+'-input',i:row})
    for(const i of [row.slice(1),[...row,0],row.map(n=>n+.5),[5,99,...row.slice(2)],[...row.slice(0,-1),row.at(-1)!+1],'x'])assert.equal(readAsk({type:id+'-input',i}),undefined)
  }
  assert.equal(decode('{"type":"toString-request","act":"join"}'),null)
})
