import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {test} from 'node:test'
import {listSweeps,needsGuardCheck,needsMobileCheck,packShards,planSpecShards,recommendExecution,resolveGuardMode,resolveScriptsOverride} from './ciShard.mjs'

test('packShards balances heaviest scripts across bounded buckets deterministically',()=>{
  assert.deepEqual(packShards([],6),[])
  const weights=new Map([['a',150],['b',120],['c',80],['d',70],['e',60],['f',50]])
  const shards=packShards(['f','a','e','b','d','c'],3,weights,200)
  assert.equal(shards.length,3)
  assert.deepEqual(shards.map(s=>s.id),['1','2','3'])
  // Greedy LPT: [a(150)+f(50)=200], [b(120)+e(60)=180], [c(80)+d(70)=150]
  assert.equal(shards[0].names,'a f')
  assert.equal(shards[1].names,'b e')
  assert.equal(shards[2].names,'c d')
  assert.equal(packShards(['a','b'],6,weights,150).length,2)
})

test('packShards collapses small workloads into fewer runners without raising critical path',()=>{
  const small=['s1','s2','s3','s4','s5']
  const single=packShards(small,10,new Map(),360)
  assert.equal(single.length,1)
  assert.equal(single[0].count,5)

  // One heavy script (500s) + three 100s scripts -> 2 shards [500, 300], not 4.
  const weights=new Map([['heavy',500],['m1',100],['m2',100],['m3',100]])
  const packed=packShards(['heavy','m1','m2','m3'],10,weights,360)
  assert.equal(packed.length,2)
  assert.equal(packed[0].estSeconds,500)
  assert.equal(packed[1].estSeconds,300)

  // A giant outlier (2700s) must not inflate targetSeconds and cram other heavy scripts together.
  const outlierWeights=new Map([['retailSurvey',2700],['peerArrival',860],['people',700],['games',580],['browser',580]])
  const spread=packShards(['retailSurvey','peerArrival','people','games','browser'],10,outlierWeights,360)
  assert.equal(spread.length,5)
})

test('listSweeps returns all non-manual sweep scripts sorted',()=>{
  const sweeps=listSweeps()
  assert.ok(sweeps.includes('roam'))
  assert.ok(sweeps.includes('retailSurvey'))
  assert.ok(sweeps.includes('bond'))
  assert.ok(sweeps.includes('benches'))
  assert.deepEqual(sweeps,[...sweeps].sort())
})

test('needsMobileCheck runs on T2 and UI/input T1 edits, skips non-UI T1 edits',()=>{
  assert.equal(needsMobileCheck('T2',['src/renderer.ts']),true)
  assert.equal(needsMobileCheck('T0',['src/styles/touch.css']),false)
  assert.equal(needsMobileCheck('T1',['src/multiplayer.ts','relay/worker.ts']),false)
  assert.equal(needsMobileCheck('T1',['src/radio.ts','src/places/mayak.ts','src/places/ukraina.ts']),false)
  assert.equal(needsMobileCheck('T1',['src/control.ts']),true)
  assert.equal(needsMobileCheck('T1',['src/joystick.ts']),true)
  assert.equal(needsMobileCheck('T1',['src/speedView.ts']),true)
  assert.equal(needsMobileCheck('T1',['src/motion.ts']),true)
  assert.equal(needsMobileCheck('T1',['src/styles/hud.css']),true)
  assert.equal(needsMobileCheck('T1',['package.json']),true)
})

test('needsGuardCheck skips T0 and pure relay/CI-plumbing edits, runs on game/build/guard edits',()=>{
  assert.equal(needsGuardCheck('T0',['src/places/mayak.ts']),false)
  assert.equal(needsGuardCheck('T1',['relay/server.ts']),false)
  assert.equal(needsGuardCheck('T1',['qa/ciShard.mjs','.github/workflows/qa-branch.yml']),false)
  assert.equal(needsGuardCheck('T1',['src/multiplayer.ts']),true)
  assert.equal(needsGuardCheck('T2',['qa/guard.mjs']),true)
  assert.equal(needsGuardCheck('T2',['build.mjs']),true)
})

test('resolveGuardMode uses smoke for non-3D T1, full for 3D/unknown T1, and locks full on T2',()=>{
  assert.equal(resolveGuardMode('T0',['src/places/mayak.ts']),'none')
  assert.equal(resolveGuardMode('T1',['relay/server.ts']),'none')
  assert.equal(resolveGuardMode('T1',['src/multiplayer.ts','src/chatDelivery.ts','src/main.ts']),'smoke')
  assert.equal(resolveGuardMode('T1',['src/radio.ts','src/lobby.ts','src/styles/lobby.css']),'smoke')
  assert.equal(resolveGuardMode('T1',['src/places/mayak.ts','src/places/ukraina.ts']),'full')
  assert.equal(resolveGuardMode('T1',['src/ukraina.ts']),'full')
  assert.equal(resolveGuardMode('T1',['src/multiplayer.ts'],'full'),'full')
  assert.equal(resolveGuardMode('T1',['src/ukraina.ts'],'smoke'),'smoke')
  // T2 cannot be downgraded to smoke.
  assert.equal(resolveGuardMode('T2',['src/renderer.ts'],'smoke'),'full')
  assert.equal(resolveGuardMode('T2',['src/multiplayer.ts','src/foliage.ts'],'auto'),'full')
  assert.throws(()=>resolveGuardMode('T1',['src/main.ts'],'bogus'),/Unknown --guard mode/)
})

test('planSpecShards scales 1..3 shards by spec count',()=>{
  assert.deepEqual(planSpecShards(0,false),[])
  assert.deepEqual(planSpecShards(25,true),['1/1'])
  assert.deepEqual(planSpecShards(150,true),['1/2','2/2'])
  assert.deepEqual(planSpecShards(890,true),['1/3','2/3','3/3'])
})

test('resolveScriptsOverride validates names and supports none',()=>{
  const scripts=new Map([['chatDelivery',{}],['peerCrowd',{}],['manualOnly',{manual:true}]])
  assert.equal(resolveScriptsOverride('',scripts),null)
  assert.deepEqual(resolveScriptsOverride('none',scripts),[])
  assert.deepEqual(resolveScriptsOverride('chatDelivery,peerCrowd,chatDelivery',scripts),['chatDelivery','peerCrowd'])
  assert.throws(()=>resolveScriptsOverride('chatDelivery,nonexistent',scripts),/Unknown or manual/)
  assert.throws(()=>resolveScriptsOverride('manualOnly',scripts),/Unknown or manual/)
})

test('recommendExecution routes idle small checks locally and busy or heavy workloads to CI',()=>{
  const idle={running:0,waiting:0,busyCpu:false,busyBrowser:false,hasExclusive:false}
  const busy={running:2,waiting:1,busyCpu:true,busyBrowser:false,hasExclusive:true}
  assert.equal(recommendExecution({tier:'T0',specCount:5,scriptCount:1,guardMode:'none',runMobile:false,queue:busy,loadRatio:1.2}).target,'local')
  assert.equal(recommendExecution({tier:'T1',specCount:12,scriptCount:1,guardMode:'none',runMobile:false,queue:idle,loadRatio:0.2}).target,'local')
  assert.equal(recommendExecution({tier:'T1',specCount:12,scriptCount:1,guardMode:'none',runMobile:false,queue:busy,loadRatio:0.2}).target,'ci')
  assert.equal(recommendExecution({tier:'T1',specCount:12,scriptCount:1,guardMode:'none',runMobile:false,queue:idle,loadRatio:0.9}).target,'ci')
  assert.equal(recommendExecution({tier:'T1',specCount:300,scriptCount:1,guardMode:'none',runMobile:false,queue:idle,loadRatio:0.2}).target,'ci')
  assert.equal(recommendExecution({tier:'T1',specCount:10,scriptCount:1,guardMode:'smoke',runMobile:false,queue:idle,loadRatio:0.2}).target,'ci')
  assert.equal(recommendExecution({tier:'T2',specCount:10,scriptCount:1,guardMode:'full',runMobile:true,queue:idle,loadRatio:0.2}).target,'ci')
})

test('ciShard CLI prints valid JSON for --all-sweeps',()=>{
  const raw=execFileSync(process.execPath,['qa/ciShard.mjs','--all-sweeps'],{encoding:'utf8'})
  const parsed=JSON.parse(raw)
  assert.ok(Array.isArray(parsed.sweeps)&&parsed.sweeps.length>=12)
})
