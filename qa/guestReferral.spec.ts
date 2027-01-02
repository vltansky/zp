import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHostedAccount} from '../account/hostedAccount.mjs'
import {codeOf,invited,leaders} from '../account/referrals.mjs'
import {movementWindow} from '../src/guestReferral.ts'

const host='https://example.com'
const inviter='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',friend='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'
const browser=()=>crypto.randomUUID()
const ip='192.0.2.12'
async function setup(){
  const rows=new Map()
  const store={
    get:async(key:string)=>rows.get(key),
    insertIfAbsent:async(key:string,row:object)=>!rows.has(key)&&!!rows.set(key,row),
    save:async(key:string,row:object)=>{rows.set(key,row)},
    referrals:async(owner?:string)=>[...rows.values()].filter(r=>r.kind==='referral'&&(!owner||r.memberId===owner)),
  }
  const code=await codeOf(store,inviter)
  async function send(body:object,member:string|null=null,route='guest',address=ip,cookie=''){
    const handler=createHostedAccount({store,publicOrigin:()=>host,currentMember:async()=>member,media:{}} as never)
    const response=await handler(new Request(host+'/api/zp/account/'+route,{method:'POST',body:JSON.stringify(body),
      headers:{origin:host,'content-type':'application/json','x-zp-member':member??'','cf-connecting-ip':address,cookie}}))
    assert.equal(response.status,200)
    return response.json()
  }
  const tick=(guest:string,ticket?:string,seconds=60,address=ip)=>send({code,guest,ticket,seconds},null,'guest',address)
  const join=(guest:string)=>send({ref:code,guest},friend,'initialize')
  return {code,tick,send,join,store,rows}
}

test('movement discards idle input, teleports, hidden time and resumed positions',()=>{
  const sample=movementWindow()
  assert.equal(sample(0,0,true),false)
  assert.equal(sample(0,0,true),false)
  assert.equal(sample(5,0,true),true)
  assert.equal(sample(3000,0,true),false)
  assert.equal(sample(3010,0,false),false)
  assert.equal(sample(3020,0,true),false)
})

test('a guest earns one referral after 900 active seconds, then registration and replay add nothing',async t=>{
  const {tick,join,store,rows}=await setup()
  let now=Date.UTC(2027,0,6,12)
  t.mock.method(Date,'now',()=>now)
  const guest=browser()
  let receipt=await tick(guest)
  assert.equal(receipt.seconds,0)
  const first=receipt.ticket
  assert.equal((await tick(guest,first)).seconds,0)
  assert.equal((await tick(browser(),first)).status,'invalid')
  assert.equal((await tick(guest,first+'x')).status,'invalid')
  for(let i=1;i<=14;i++){
    now+=60000
    receipt=await tick(guest,receipt.ticket)
    assert.equal(receipt.seconds,i*60)
  }
  assert.deepEqual(await invited(store,inviter),{joined:0,played:0})
  now+=60000
  const results=await Promise.all([tick(guest,receipt.ticket),tick(guest,receipt.ticket)])
  assert.equal(results.filter(r=>r.status==='qualified').length,1)
  assert.equal((await tick(guest,receipt.ticket,60,'192.0.2.33')).status,'duplicate')
  assert.equal((await join(guest)).referral,'duplicate')
  assert.deepEqual(await invited(store,inviter),{joined:1,played:1})
  assert.equal((await leaders(store,inviter,now)).score,1)
  assert.ok(!JSON.stringify([...rows]).includes(ip))
})

test('signup wins a pending browser, the signed-in path still earns at ten minutes',async t=>{
  const {tick,join,send,store,code}=await setup()
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  const guest=browser(),start=await tick(guest)
  assert.equal((await join(guest)).referral,'credited')
  assert.equal((await tick(guest,start.ticket)).status,'duplicate')
  assert.equal((await send({code,guest:browser()},inviter)).status,'member')
  for(let i=0;i<5;i++){now+=120000;await send({seconds:120},friend,'play')}
  assert.deepEqual(await invited(store,inviter),{joined:1,played:1})
})

test('same IP allows household guests, limits bursts and never blocks a signed-up friend',async t=>{
  const {tick,join,store}=await setup()
  let now=Date.UTC(2027,0,6,12)
  t.mock.method(Date,'now',()=>now)
  for(let n=0;n<4;n++){
    const guest=browser()
    let r=await tick(guest)
    for(let i=0;i<15;i++){now+=60000;r=await tick(guest,r.ticket)}
    assert.equal(r.status,n===3?'limit':'qualified')
    if(n===3)assert.equal((await join(guest)).referral,'credited')
  }
  assert.deepEqual(await invited(store,inviter),{joined:4,played:3})
})

test('signup races the last tick, including when a VPN and a new local ID leave only the cookie',async t=>{
  const {tick,send,code,store}=await setup()
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  const guest=browser()
  let receipt=await tick(guest)
  for(let i=0;i<14;i++){now+=60000;receipt=await tick(guest,receipt.ticket)}
  now+=60000
  const [last,signup]=await Promise.all([tick(guest,receipt.ticket),send({guest:browser(),ref:code},friend,'initialize',
    '192.0.2.99','other=1; __Host-zp-invite='+guest)])
  assert.equal(Number(last.status==='qualified')+Number(signup.referral==='credited'),1)
  assert.equal((await invited(store,inviter)).joined,1)
})

test('overlap supports a credit, burst is flagged and an old receipt expires',async t=>{
  const {tick,send,rows}=await setup()
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  const guest=browser(),first=await tick(guest)
  let r=first
  await send({},inviter,'invite-motion')
  for(let i=0;i<5;i++)rows.set('prior'+i,{kind:'referral',memberId:inviter,profile:{guest:true,qualifiedAt:now+850000}})
  for(let i=0;i<15;i++){now+=60000;r=await tick(guest,r.ticket)}
  assert.equal(r.overlap,true)
  assert.equal(r.burst,true)
  const another=browser(),start=await tick(another)
  now+=30*86400000
  assert.equal((await tick(another,start.ticket)).status,'expired')
})
