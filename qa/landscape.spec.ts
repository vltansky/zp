import test from 'node:test'
import assert from 'node:assert/strict'
import {lockLandscape} from '../src/landscape.ts'

test('explicit fullscreen tolerates missing or rejected orientation locks',async()=>{
  const calls:string[]=[]
  await lockLandscape({lock:async to=>{calls.push(to)}})
  await lockLandscape({})
  await lockLandscape({lock:async()=>{throw new DOMException('denied')}})
  await lockLandscape({lock:()=>{throw new TypeError('old engine')}})
  assert.deepEqual(calls,['landscape'])
})
