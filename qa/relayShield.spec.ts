import {test} from 'node:test'
import assert from 'node:assert/strict'
import {shieldState,siteverify} from '../relay/shield.js'
import {vpnRanges} from '../relay/vpn.js'

test('IPv4 and IPv6 VPN ranges match only their own networks',()=>{
  const match=vpnRanges('192.0.2.0/24\n2001:db8::/48')
  assert.ok(match('192.0.2.255'))
  assert.ok(match('2001:db8:0:1::7'))
  assert.ok(!match('192.0.3.0'))
  assert.ok(!match('2001:db8:1::1'))
  assert.throws(()=>vpnRanges('0.0.0.0/0'))
})

test('VPN alone is allowed, repeated joins trigger a challenge and tickets are bound and single-use',()=>{
  const guard=shieldState(),ip='192.0.2.1'
  const join=(now=1,ticket='')=>guard({op:'join',ip,ticket,vpn:true},now)
  assert.equal(join().challenge,false)
  for(let i=0;i<5;i++)join()
  assert.equal(join().challenge,true)
  const {ticket}=guard({op:'ticket',ip},2)
  assert.equal(guard({op:'join',ip:'192.0.2.2',risk:true,ticket},3).challenge,true)
  assert.equal(join(4,ticket).challenge,false)
  assert.equal(join(5,ticket).challenge,true)
  const expired=guard({op:'ticket',ip},6).ticket
  assert.equal(join(70000,expired).verified,false)
  assert.equal(join(70001).challenge,false)
})

test('distributed join burst challenges additional clients and recovers',()=>{
  const guard=shieldState()
  for(let i=0;i<120;i++)guard({op:'join',ip:'192.0.2.'+i},1)
  assert.ok(guard({op:'join',ip:'192.0.2.222'},2).challenge)
  assert.equal(guard({op:'join',ip:'192.0.2.222'},13000).challenge,false)
})

test('cross-city copy floods suppress only that message and expire',()=>{
  const guard=shieldState()
  const chat=(source:string,city:number,now=1,key='one')=>guard({op:'chat',source,city,key},now).blocked
  assert.equal(chat('a',1),false)
  assert.equal(chat('b',2),false)
  assert.equal(chat('c',3),true)
  assert.equal(chat('d',1,2,'other'),false)
  assert.equal(chat('d',1,30000),false)
  assert.equal(chat('d',1,30001),false)
  assert.equal(chat('d',1,30002),false)
  assert.equal(chat('d',1,30003),true)
})

test('Turnstile requires server validation for the intended site and action',async t=>{
  let reply={success:true,hostname:'www.vltansky.com',action:'join'}
  const mock=t.mock.method(globalThis,'fetch',async()=>Response.json(reply))
  const check=()=>siteverify('test','token','www.vltansky.com')
  assert.ok(await check())
  reply={...reply,hostname:'other.example'}
  assert.ok(!await check())
  reply={success:true,hostname:'www.vltansky.com',action:'other'}
  assert.ok(!await check())
  reply={...reply,success:false,action:'join'}
  assert.ok(!await check())
  assert.equal(mock.mock.callCount(),4)
})

test('a relay ticket requires a verified origin and response and cannot be replayed',async t=>{
  const {default:relay}=await import('../relay/public.js')
  const guard=shieldState()
  const origin='https://www.vltansky.com'
  const env={ORIGINS:origin,ZP_TURNSTILE_SECRET:'test',MEMORY:{idFromName:()=>'',get:()=>({
    fetch:async(_:string,init:RequestInit)=>Response.json(guard(JSON.parse(String(init.body)),Date.now()))
  })}}
  const post=(site:string)=>relay.fetch(new Request('https://relay/verify',{method:'POST',body:'token',
    headers:{Origin:site,'content-length':'5','CF-Connecting-IP':'192.0.2.1'}}),env)
  const provider=t.mock.method(globalThis,'fetch',async()=>Response.json({success:true,hostname:'www.vltansky.com',action:'join'}))
  assert.equal((await post('https://other.example')).status,403)
  assert.equal(provider.mock.callCount(),0)
  const response=await post(origin)
  assert.equal(response.status,200)
  assert.equal(response.headers.get('access-control-allow-origin'),origin)
  const ticket=await response.text()
  const join=()=>guard({op:'join',risk:true,ticket,ip:'192.0.2.1'},Date.now())
  assert.ok(join().verified)
  assert.ok(join().challenge)
})

test('long copied chat is checked before Luna and only hashes cross the room boundary',async t=>{
  const {reviewChat}=await import('../relay/luna.js')
  const guard=shieldState(),sent:string[]=[],denied:string[]=[]
  const model=t.mock.method(globalThis,'fetch',async()=>Response.json({answers:
    ['profanity','sexual_solicitation','ethnic_harassment','ukraine_hate'].map(name=>({type:'predicate',name,probability:0}))}))
  const room={peers:new Map(),send:(_:unknown,raw:string)=>denied.push(raw),env:{ZP_SHIELD:'on',MEMORY:{
    idFromName:(id:string)=>id,get:(id:string)=>({fetch:async(_:string,init:RequestInit)=>{
      const payload=String(init.body)
      assert.doesNotMatch(payload,/the railway station/i)
      return Response.json(id==='access'?guard(JSON.parse(payload),Date.now()):null)
    }})}}}
  for(let city=1;city<=3;city++){
    const socket={},peer={id:0,source:'mask'+city,cityNumber:city}
    room.peers.set(socket,peer)
    await reviewChat(room,socket,peer,{id:1,text:'Meet at the railway station'+'!'.repeat(city)},()=>sent.push('sent'))
  }
  assert.equal(model.mock.callCount(),2)
  assert.equal(sent.length,2)
  assert.equal(denied.length,1)
})

test('VPN refresh uses a Workers-compatible redirect mode and rejects redirects',async t=>{
  const {networkCheck}=await import('../relay/vpn.js')
  let redirected=false,task:Promise<unknown>|undefined
  const mock=t.mock.method(globalThis,'fetch',async(_:string,options:RequestInit)=>{
    if(options.redirect!=='manual')throw Error('Unsupported or unsafe redirect mode')
    return redirected?new Response(null,{status:302}):new Response('192.0.2.0/24\n'.repeat(101))
  })
  const state={waitUntil:(p:Promise<unknown>)=>{task=p}}
  for(redirected of [false,true]){
    const check=networkCheck(state,{})
    assert.equal(check('192.0.2.1'),null)
    await task
    assert.equal(check('192.0.2.1'),redirected?null:true)
  }
  assert.equal(mock.mock.callCount(),4)
})
