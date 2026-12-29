import test from 'node:test'
import assert from 'node:assert/strict'
import {replaced} from '../src/newRelease.ts'
import {DistrictPacks} from '../src/districtPacks.ts'
import type {World} from '../src/geography.ts'

const page=(id:string)=>`<script type="module" crossorigin src="/zp/assets/index-${id}.js"></script>`

test('a page notices only a release that is already on the site',()=>{
  const own='https://www.vltansky.com/zp/assets/index-BiWtijTI.js'
  assert.equal(replaced(page('BiWtijTI'),own),false)
  assert.equal(replaced(page('Cq-x_9aB'),own),true)
  // An error page, the development server and the standalone file say nothing.
  assert.equal(replaced('<h1>404</h1>',own),false)
  assert.equal(replaced(page('Cq-x_9aB'),'http://localhost:5173/zp/src/launch.ts'),false)
  assert.equal(replaced(page('Cq-x_9aB'),undefined),false)
})

test('a district file missing from the site is reported, a busy site is not',async t=>{
  let status=404,missing=0
  t.mock.method(globalThis,'fetch',async()=>new Response('',{status}))
  Object.assign(globalThis,{dispatchEvent:(e:Event)=>{if(e.type==='zp-missing')missing++;return true}})
  t.after(()=>{delete (globalThis as {dispatchEvent?:unknown}).dispatchEvent})
  const packs=()=>new DistrictPacks({city:{regions:{'0_1':'/zp/assets/region-0_1-0123456789abcdef.bin'}}} as unknown as World,()=>{})
  await assert.rejects(async()=>packs().request({i:0,j:0},0))
  assert.equal(missing,1)
  status=403
  await assert.rejects(async()=>packs().request({i:0,j:0},0))
  assert.equal(missing,1)
})
