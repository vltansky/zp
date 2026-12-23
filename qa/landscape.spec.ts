import test from 'node:test'
import assert from 'node:assert/strict'
import {enterLandscape,lockLandscape,offersLandscape} from '../src/landscape.ts'

test('only an undecided touch player is offered the turn, and captures stay clean',()=>{
  assert.equal(offersLandscape('',true,false),true)
  assert.equal(offersLandscape('',false,false),false,'a mouse player never sees it')
  assert.equal(offersLandscape('',true,true),false,'portrait was chosen for this session')
  assert.equal(offersLandscape('?qa&touch=1',true,false),false)
  assert.equal(offersLandscape('?qa&rotate=1',true,false),true)
  assert.equal(offersLandscape('?rotate=0',true,false),false)
})

function phone({refuse='',lock=true}={}){
  const calls:string[]=[]
  const step=async(name:string)=>{calls.push(name);if(name===refuse)throw new DOMException('denied','NotSupportedError')}
  const page={fullscreenElement:null as Element|null,documentElement:{requestFullscreen:async()=>{
    await step('fullscreen');page.fullscreenElement={} as Element
  }}}
  return {calls,page,orientation:lock?{lock:(to:string)=>step(to)}:{}}
}
test('fullscreen comes before the lock, once',async()=>{
  const {calls,page,orientation}=phone()
  await enterLandscape(page,orientation,false)
  assert.deepEqual(calls,['fullscreen','landscape'])
  await enterLandscape(page,orientation,false)
  assert.deepEqual(calls,['fullscreen','landscape','landscape'],'an already full screen is only turned')
})
test('refusals and missing APIs never reach the player',async()=>{
  for(const refuse of ['fullscreen','landscape']){
    const {calls,page,orientation}=phone({refuse})
    await enterLandscape(page,orientation,false)
    assert.equal(calls.at(-1),refuse)
  }
  const ios=phone({lock:false})
  await enterLandscape(ios.page,ios.orientation,false)
  await enterLandscape({documentElement:{}},{},false)
  await lockLandscape({},false)
  await lockLandscape({lock:()=>{throw new TypeError('old engine')}},false)
  assert.deepEqual(ios.calls,[])
})
test('a player who chose portrait is never turned',async()=>{
  const {calls,page,orientation}=phone()
  await enterLandscape(page,orientation,true)
  await lockLandscape(orientation,true)
  assert.deepEqual(calls,[])
})
