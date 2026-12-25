import assert from 'node:assert/strict'
import test from 'node:test'
import {cityRenderer,NoGraphics} from '../src/cityRenderer.ts'

const canvas={} as HTMLCanvasElement
type Renderer=Awaited<ReturnType<typeof cityRenderer>>

function browser(refusals:number){
  const asked:unknown[]=[],waits:number[]=[]
  const city={} as Renderer
  const start=()=>cityRenderer(canvas,options=>{
    asked.push(options.powerPreference)
    if(asked.length<=refusals)throw Error('Error creating WebGL context.')
    return city
  },async ms=>{waits.push(ms)})
  return {asked,waits,city,start}
}

test('a working browser gets the fast card at once',async()=>{
  const {asked,waits,city,start}=browser(0)
  assert.equal(await start(),city)
  assert.deepEqual(asked,['high-performance'])
  assert.deepEqual(waits,[])
})

test('a refused context is asked for again with any card',async()=>{
  const {asked,waits,city,start}=browser(2)
  assert.equal(await start(),city)
  assert.deepEqual(asked,['high-performance',undefined,undefined])
  assert.equal(waits.length,2)
})

test('a browser without 3D graphics ends in its own error',async()=>{
  const {asked,start}=browser(Infinity)
  await assert.rejects(start(),NoGraphics)
  assert.equal(asked.length,4)
})
