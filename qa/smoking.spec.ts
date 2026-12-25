import test from 'node:test'
import assert from 'node:assert/strict'
import {noSmoking,smoking,type SmokeCue} from '../src/smoking.ts'

const run=(s:ReturnType<typeof smoking>,seconds:number,each=()=>{})=>{
  for(let t=0;t<seconds;t+=1/60){s.frame(1/60);each()}
}

test('one hand brings the lighter first and takes the cigarette after',()=>{
  const cues:SmokeCue[]=[],s=smoking(c=>cues.push(c)),held:string[]=[]
  assert.equal(s.shown,0)
  assert.ok(s.use())
  let flameInHand=true
  run(s,4.2,()=>{
    if(held.at(-1)!==s.holding)held.push(s.holding)
    if(s.flame&&s.holding!=='lighter')flameInHand=false
    assert.ok(s.lips||s.holding==='cigarette','the cigarette never vanishes')
  })
  assert.deepEqual(held,['lighter','nothing','cigarette'])
  assert.ok(flameInHand)
  assert.deepEqual(cues,['flint','inhale','exhale'])
  assert.equal(s.stage,'hold')
  assert.deepEqual([s.raise,s.shown],[0,1])
})

test('a drag cannot be interrupted by another and burns the cigarette',()=>{
  const cues:SmokeCue[]=[],s=smoking(c=>cues.push(c))
  s.use()
  assert.equal(s.use(),false,'busy lighting')
  assert.equal(s.toss(),false)
  run(s,4.2)
  const before=s.burn
  cues.length=0
  assert.ok(s.use());assert.equal(s.use(),false)
  run(s,3.2)
  assert.equal(s.stage,'hold')
  assert.ok(s.burn-before>.07)
  assert.deepEqual(cues,['inhale','exhale'])
})

test('it burns down by itself, and the next one is fresh',()=>{
  const cues:SmokeCue[]=[],s=smoking(c=>cues.push(c))
  s.use();run(s,100)
  assert.equal(s.stage,'hold')
  run(s,70)
  assert.equal(s.stage,'out')
  assert.equal(cues.filter(c=>c==='flick').length,1)
  s.use()
  assert.equal(s.burn,0)
  s.stop()
  assert.equal(s.lit,false)
})

test('a pause holds everything still',()=>{
  const s=smoking()
  s.use();run(s,1.5)
  const flame=s.flame
  for(let i=0;i<100;i++)s.frame(0)
  assert.equal(s.flame,flame)
})

test('nobody smokes at the wheel, on a bus, at a table, in the club or in the water',()=>{
  type Who=Parameters<typeof noSmoking>[0]
  const free={drive:false,inClub:false} as Who
  assert.equal(noSmoking(free),undefined)
  for(const busy of [{drive:true},{trip:{}},{seat:{}},{inClub:true},{craft:{active:'boat'}},{swim:{}}])
    assert.ok(noSmoking({...free,...busy} as Who),JSON.stringify(busy))
})
