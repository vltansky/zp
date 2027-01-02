import test from 'node:test'
import assert from 'node:assert/strict'
import {newEntries,noticeCooldownMs,releaseScript,replaced,shouldNotifyRoutine,shouldSilentReload,silentReloadMs,unseenBuildIds} from '../src/newRelease.ts'
import {DistrictPacks} from '../src/districtPacks.ts'
import type {World} from '../src/geography.ts'

const page=(id:string)=>`<script type="module" crossorigin src="/zp/assets/index-${id}.js"></script>`

test('a page notices only a release that is already on the site',()=>{
  const own='https://www.vltansky.com/zp/assets/index-BiWtijTI.js'
  assert.equal(replaced(page('BiWtijTI'),own),false)
  assert.equal(replaced(page('Cq-x_9aB'),own),true)
  assert.equal(releaseScript(page('Cq-x_9aB')),'assets/index-Cq-x_9aB.js')
  // An error page, the development server and the standalone file say nothing.
  assert.equal(replaced('<h1>404</h1>',own),false)
  assert.equal(replaced(page('Cq-x_9aB'),'http://localhost:5173/zp/src/launch.ts'),false)
  assert.equal(replaced(page('Cq-x_9aB'),undefined),false)
})

test('newEntries finds only changes added after the running build, including same-day UUIDs',()=>{
  const recent=[
    {date:'2027-01-01',id:'ffff0001-0000-4000-8000-000000000000',text:'Old top'},
    {date:'2027-01-01',id:'11110002-0000-4000-8000-000000000000',text:'Added later same day'},
    {date:'2026-12-31',id:'aaaa0003-0000-4000-8000-000000000000',text:'Yesterday'},
  ]
  const known=new Set(['ffff0001','aaaa0003'])
  assert.deepEqual(newEntries(recent,known).map(e=>e.text),['Added later same day'])
  assert.deepEqual(newEntries(recent,new Set()),[])
})

test('frequent deploys batch routine notifications and silently reload only after a long pause',()=>{
  assert.equal(shouldNotifyRoutine(0,100_000,-1),false,'technical-only build stays quiet on HUD')
  assert.equal(shouldNotifyRoutine(2,100_000,-1),true,'first player-visible update notifies')
  assert.equal(shouldNotifyRoutine(3,100_000+noticeCooldownMs-1,100_000),false,'cooldown batches rapid deploys')
  assert.equal(shouldNotifyRoutine(3,100_000+noticeCooldownMs,100_000),true,'notifies again after cooldown')

  assert.equal(shouldSilentReload(silentReloadMs-1,false,false),false)
  assert.equal(shouldSilentReload(silentReloadMs,false,false),true)
  assert.equal(shouldSilentReload(silentReloadMs,true,false),false,'never reloads over an open dialog')
  assert.equal(shouldSilentReload(silentReloadMs,false,true),false,'urgent state stays explicit')
})

test('unseenBuildIds skips first visits and diffs returning visits against stored IDs',()=>{
  assert.deepEqual(unseenBuildIds(['aaa11111','bbb22222'],null),[],'first visit shows no recap')
  assert.deepEqual(unseenBuildIds(['aaa11111','bbb22222','ccc33333'],['aaa11111','bbb22222']),['ccc33333'])
  assert.deepEqual(unseenBuildIds(['aaa11111'],['aaa11111']),[])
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
