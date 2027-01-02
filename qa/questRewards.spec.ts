// Own process: tests signed-in saveScope and wallet caching in isolation.
import {test} from 'node:test'
import assert from 'node:assert/strict'

const local=new Map<string,string>()
const session=new Map<string,string>([['zp-wix-player','member-alice']])
const makeStorage=(map:Map<string,string>)=>({
  getItem:(k:string)=>map.get(k)??null,
  setItem:(k:string,v:string)=>{map.set(k,v)},
  removeItem:(k:string)=>{map.delete(k)},
})
Object.assign(globalThis,{
  __ZP_WIX_ACCOUNT__:true,
  __ZP_WIX_HOSTED__:false,
  localStorage:makeStorage(local),
  sessionStorage:makeStorage(session),
  window:{dispatchEvent(){}},
})

const {playerStore,saveScope}=await import('../src/playerSave.ts')
const {Progress,payOf,storageKey}=await import('../src/games/progress.ts')
const {missions}=await import('../src/games/missions.ts')
const {races}=await import('../src/games/race.ts')
const {buy,left,rememberEarned}=await import('../src/pastimes/wallet.ts')

test('signed-in players receive quest and race rewards in their scoped wallet',()=>{
  assert.equal(saveScope,'member-alice')
  const progress=new Progress(missions,()=>playerStore)
  const racing=new Progress(races,()=>playerStore,'zp-racing')
  assert.equal(left(),0)

  const m=missions[0]
  const first=progress.record(m,{met:[true,false,false],rows:[]})
  assert.equal(first.added,payOf(m,1))
  assert.equal(local.get('zp-games'),undefined,'guest storage stays untouched')
  assert.ok(local.has('zp-member:member-alice:zp-games'),'member save is scoped')
  assert.equal(left(),payOf(m,1),'signed-in wallet reads scoped quest rewards')

  const upgraded=progress.record(m,{met:[true,true,true],rows:[]})
  assert.equal(upgraded.added,m.pay-payOf(m,1))
  assert.equal(left(),m.pay)

  const r=races[0]
  racing.record(r,{met:[true,true,true],rows:[]})
  assert.equal(left(),m.pay+r.pay)

  assert.ok(buy('burger',25,false))
  assert.equal(left(),m.pay+r.pay-25)
  assert.equal(local.get('zp-purse'),undefined,'guest purse stays untouched')
  assert.ok(local.has('zp-member:member-alice:zp-purse'),'member purse is scoped')
})

test('blocked storage still exposes in-session quest earnings via rememberEarned',()=>{
  Object.assign(globalThis,{
    localStorage:{getItem(){throw Error('denied')},setItem(){throw Error('denied')},removeItem(){}},
  })
  rememberEarned(storageKey,180)
  assert.equal(left(),155,'180 earned minus 25 already spent in-memory')
})
