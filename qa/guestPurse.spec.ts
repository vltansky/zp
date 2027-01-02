// Own process: a signed-in save scope is fixed when the modules load.
import {test} from 'node:test'
import assert from 'node:assert/strict'

const local=new Map<string,string>()
const storage=(map:Map<string,string>)=>({
  getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)},removeItem:(k:string)=>{map.delete(k)},
})
Object.assign(globalThis,{__ZP_WIX_ACCOUNT__:true,__ZP_WIX_HOSTED__:false,
  localStorage:storage(local),sessionStorage:storage(new Map([['zp-wix-player','alice']])),window:{dispatchEvent(){}}})
const {mergeProgress,readProgress,storeProgress}=await import('../src/accountProgress.ts')

const member='zp-member:alice:'
const games=(best:{[id:string]:number})=>JSON.stringify({v:1,best:Object.fromEntries(Object.entries(best).map(([id,pay])=>[id,{stars:3,pay,plays:1}]))})
const importGuest=()=>storeProgress('alice',mergeProgress(readProgress('alice'),readProgress(null)))
const bought=(spent:number)=>JSON.stringify({spent,things:['rod','rims-dome'],wheels:'rims-dome'})
let page=0
// The purse is read once per page, so every load gets its own module.
const load=()=>import('../src/pastimes/wallet.ts?page='+ ++page) as Promise<typeof import('../src/pastimes/wallet.ts')>

test('imported guest progress brings its purchases and their price once',async()=>{
  local.clear()
  local.set('zp-games',games({a:600}));local.set('zp-purse',bought(324))
  importGuest()
  for(let i=0;i<2;i++){
    const w=await load()
    assert.equal(w.left(),276);assert.ok(w.owns('rod'));assert.equal(w.worn('wheels'),'rims-dome')
  }
  // Wheels taken off stay off, and only later guest spending is added.
  ;(await load()).wear('wheels',undefined)
  local.set('zp-purse',bought(349))
  const w=await load()
  assert.equal(w.left(),251);assert.equal(w.worn('wheels'),undefined)
  assert.equal(local.get('zp-purse'),bought(349),'the guest purse stays as it was')
})
test('without the import the things come along and new rewards stay whole',async()=>{
  local.clear()
  local.set('zp-games',games({a:600}));local.set('zp-purse',bought(324))
  local.set(member+'zp-games',games({b:200}))
  const before=await load()
  assert.ok(before.owns('rod'));assert.equal(before.left(),200)
  importGuest()
  assert.equal((await load()).left(),476)
})
test('a task done twice pays once and leaves no debt',async()=>{
  local.clear()
  local.set('zp-games',games({a:600}));local.set('zp-purse',bought(500))
  local.set(member+'zp-games',games({a:600}));local.set(member+'zp-purse','{"spent":400,"things":[]}')
  assert.equal((await load()).left(),0)
  local.set(member+'zp-games',games({a:600,b:200}))
  assert.equal((await load()).left(),200)
})
