// Own process: the save scope is fixed when the modules load.
import {test} from 'node:test'
import assert from 'node:assert/strict'

const box=(seed:[string,string][]=[])=>{
  const map=new Map(seed)
  return new Proxy({} as Record<string,string>,{
    get:(_,k)=>k==='getItem'?(n:string)=>map.get(n)??null:k==='setItem'?(n:string,v:string)=>{map.set(n,v)}:
      k==='removeItem'?(n:string)=>{map.delete(n)}:k==='clear'?()=>map.clear():undefined,
    ownKeys:()=>[...map.keys()],getOwnPropertyDescriptor:()=>({enumerable:true,configurable:true}),
  }) as unknown as Storage
}
const local=box()
Object.assign(globalThis,{__ZP_WIX_ACCOUNT__:true,__ZP_WIX_HOSTED__:false,localStorage:local,
  sessionStorage:box([['zp-wix-player','alice']]),window:new EventTarget()})
const {carryGuest}=await import('../src/guestCarry.ts')
const {lookOf,mergeLook,pendingLook,restoreLook,saveColours,saveTuning}=await import('../src/carLook.ts')
const {loginEnded,pendingKeys}=await import('../src/playerSave.ts')
const {keepLogin}=await import('../src/keepLogin.ts')
const mine=(key:string)=>local.getItem('zp-member:alice:'+key)

test('signing in keeps the tuning, and a new account also gets the progress and places',()=>{
  local.clear()
  for(const [k,v] of [['zp-tuning-tavria','6'],['zp-tuning-lanos','2'],['zp-plan-2107','3'],['zp-plate-digits','1234'],['zp-album','["dam"]'],['zp-home','{"p":[1,2]}'],['zp-purse','{}']])local.setItem(k,v)
  local.setItem('zp-member:alice:zp-tuning-lanos','1')
  carryGuest('alice',false)
  assert.deepEqual([mine('zp-tuning-tavria'),mine('zp-tuning-lanos'),mine('zp-plan-2107'),mine('zp-plate-digits')],['6','1','3','1234'])
  assert.deepEqual([mine('zp-album'),mine('zp-home')],[null,null],'an existing account asks before taking progress')
  assert.deepEqual([...pendingKeys('alice')],['zp-tuning-tavria'])
  carryGuest('alice',true)
  assert.deepEqual([mine('zp-album'),mine('zp-home')],['["dam"]','{"p":[1,2]}'])
  assert.ok(['zp-album','zp-home'].every(k=>pendingKeys('alice').has(k)))
  assert.equal(local.getItem('zp-tuning-tavria'),'6','the guest save stays')
})
test('a guest who tuned the same car does not overwrite the account',()=>{
  local.clear()
  local.setItem('zp-tuning-tavria','1')
  restoreLook('alice',{tuning:{tavria:6}})
  carryGuest('alice',false)
  assert.equal(mine('zp-tuning-tavria'),'6')
  assert.equal(pendingKeys('alice').size,0)
})
test('the account learns changed cars only and gives them to another device',()=>{
  local.clear()
  saveTuning('tavria',6)
  saveColours({tavria:'red'})
  const keys=pendingKeys('alice'),sent=pendingLook(keys)
  assert.deepEqual(sent,{tuning:{tavria:6},colours:{tavria:'red'}})
  assert.equal(keys.size,0,'nothing is left to count as progress')
  const cloud=mergeLook({tuning:{lanos:2,tavria:1},colours:{lanos:'blue'}},sent)
  assert.deepEqual(cloud,{tuning:{lanos:2,tavria:6},colours:{tavria:'red'}})
  assert.deepEqual(mergeLook(cloud,undefined),cloud,'a save without cars loses nothing')
  local.clear()
  assert.equal(restoreLook('alice',cloud),true)
  assert.equal(mine('zp-tuning-lanos'),'2')
  assert.equal(local.getItem('zp-car-colours'),'{"tavria":"red"}')
  assert.equal(restoreLook('alice',cloud),false)
  // A change that has not been sent yet wins over the account.
  saveTuning('lanos',0)
  restoreLook('alice',cloud)
  assert.equal(mine('zp-tuning-lanos'),'0')
  assert.deepEqual(pendingLook(pendingKeys('alice')),{tuning:{lanos:0}})
})
test('cars tuned before accounts kept them are sent once',()=>{
  local.clear()
  local.setItem('zp-member:alice:zp-tuning-tavria','6')
  local.setItem('zp-car-colours','{"tavria":"red"}')
  restoreLook('alice',undefined)
  assert.deepEqual([...pendingKeys('alice')].sort(),['zp-car-colours','zp-tuning-tavria'])
})
test('the server takes only known fields',()=>{
  assert.equal(lookOf({tuning:{'../x':1,lanos:'2',tavria:1.5,nexia:999},other:1}),undefined)
  assert.deepEqual(lookOf({tuning:{lanos:2},colours:{lanos:'<b>',tavria:'red'},x:1}),{tuning:{lanos:2},colours:{tavria:'red'}})
  assert.deepEqual(lookOf({colours:{}}),{colours:{}})
})
test('only signing out drops the save, a login that ended does not',()=>{
  local.clear()
  assert.equal(loginEnded(),false)
  local.setItem('zp-wix-last-player','alice')
  assert.equal(loginEnded(),true)
  local.setItem('zp-wix-last-player','bob')
  assert.equal(loginEnded(),false)
})
test('the first address keeps a member signed in and leaves guests alone',()=>{
  const at=(role:string)=>'a=1; wixSession='+encodeURIComponent(JSON.stringify({tokens:{refreshToken:{role,value:'r'}}}))
  const page={cookie:at('member')}
  assert.equal(keepLogin(page,'https://www.vltansky.com'),true)
  assert.match(page.cookie,/^wixSession=%7B.*; Path=\/; Secure; Max-Age=15552000$/)
  assert.equal(keepLogin({cookie:at('visitor')},'https://www.vltansky.com'),false)
  assert.equal(keepLogin({cookie:at('member')},'https://mistoua.com'),false)
  assert.equal(keepLogin({cookie:'wixSession=%'},'https://www.vltansky.com'),false)
})
