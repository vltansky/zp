import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHostedAccount} from '../account/hostedAccount.mjs'
import {City} from '../relay/city.js'
import {revision} from '../src/cityWire.ts'

const boss='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',friend='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
const site='https://example.com'
function account(){
  const rows=new Map(),emails:Record<string,string>={[boss]:'Boss@Example.com',[friend]:'friend@example.com'}
  let member:string|null=null
  const handler=createHostedAccount({
    publicOrigin:()=>site,currentMember:async()=>member,owners:['boss@example.com'],roles:[{email:'helper@example.com',role:'admin'}],
    confirmedEmail:async(id:string)=>emails[id],
    store:{
      get:async(id:string)=>rows.get(id),
      insertIfAbsent:async(id:string,row:object)=>!rows.has(id)&&!!rows.set(id,row),
      save:async(id:string,row:object)=>{rows.set(id,row)},
    },
    media:{},
  } as unknown as Parameters<typeof createHostedAccount>[0])
  const ask=async(as:string|null,route:string,body?:object)=>{
    member=as
    const reply=await handler(new Request(site+'/api/zp/account'+route,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
      headers:{origin:site,'content-type':'application/json',...as&&{'x-zp-member':as}}}))
    return {status:reply.status,body:await reply.json()}
  }
  return {ask,emails,rows}
}

test('only the owner edits the roles, and only a confirmed email gets the role',async()=>{
  const {ask,emails,rows}=account()
  const owner=(await ask(boss,'/session')).body
  assert.equal(owner.owner,true)
  assert.match(owner.badge,/^admin\.\d{13}\.[\w-]{86}$/)
  assert.deepEqual((await ask(friend,'/session')).body,{member:friend})
  for(const as of [friend,null])for(const body of [undefined,{email:'friend@example.com',role:'admin'}])
    assert.equal((await ask(as,'/roles',body)).status,as?403:401)
  assert.equal((await ask(boss,'/roles',{email:'nonsense',role:'vip'})).status,400)
  assert.equal((await ask(boss,'/roles',{email:'friend@example.com',role:'king'})).status,400)
  assert.deepEqual((await ask(boss,'/roles',{email:' Friend@Example.com ',role:'vip'})).body,
    {roles:[{email:'helper@example.com',role:'admin'},{email:'friend@example.com',role:'vip'}]})
  const now=(await ask(friend,'/session')).body
  assert.equal(now.role,'vip')
  assert.match(now.badge,/^vip\./)
  assert.equal(now.owner,undefined)
  assert.equal((await ask(friend,'/roles')).status,403)
  // Wix has not confirmed the address any more.
  emails[friend]=''
  assert.deepEqual((await ask(friend,'/session')).body,{member:friend})
  emails[friend]='friend@example.com'
  await ask(boss,'/roles',{email:'friend@example.com',role:null})
  assert.deepEqual((await ask(friend,'/session')).body,{member:friend})
  assert.equal('d' in (await ask(null,'/badge-key')).body,false,'the private key stays on the site')
  // A broken role lookup still signs the player in.
  rows.set('zp-badge-key',{profile:{secret:'broken'}})
  assert.deepEqual((await ask(boss,'/session')).body,{member:boss,retry:true})
})

type Wire={type:string,name:string,badges?:true,roster:{name:string,role?:string}[]}
class Socket{
  got:Wire[]=[];closed=false
  listeners=new Map<string,(e:unknown)=>void>()
  accept(){}
  send(raw:string){this.got.push(JSON.parse(raw))}
  close(){this.closed=true}
  addEventListener(type:string,run:(e:unknown)=>void){this.listeners.set(type,run)}
  say(event:object){this.listeners.get('message')!({data:JSON.stringify(event)})}
  of(type:string){return this.got.filter(e=>e.type===type)}
}
function join(room:City,ip='1.1.1.1'){
  const real=globalThis.Response,socket=new Socket()
  Object.assign(globalThis,{WebSocketPair:class{0=new Socket();1=socket},Response:class{}})
  try{room.fetch({url:`https://relay/?v=${revision}`,headers:{get:()=>ip}} as unknown as Request)}
  finally{globalThis.Response=real;Reflect.deleteProperty(globalThis,'WebSocketPair')}
  return socket
}

test('the relay shows the badge for a pass signed by the site and ignores every other claim',async t=>{
  const {ask}=account(),{badge}=(await ask(boss,'/session')).body,key=(await ask(null,'/badge-key')).body
  const fetched=t.mock.method(globalThis,'fetch',async()=>Response.json(key))
  const room=new City(null,{CHAT:'on',BADGE_KEY:site})
  const settle=()=>new Promise(r=>setTimeout(r,50))
  const admin=join(room),other=join(room)
  t.after(()=>{for(const s of [...room.peers.keys()])room.drop(s,'left')})
  assert.equal(admin.of('welcome')[0].badges,true)
  const [role,until,sign]=badge.split('.')
  assert.equal(role,'admin')
  other.say({type:'pose',seq:1,x:0,y:1,z:0,yaw:0,model:0,jump:false,role:'admin'})
  other.say({type:'badge',badge:'admin.'+(Number(until)+1000)+'.'+sign})
  other.say({type:'badge',badge:'admin.1000000000000.'+sign})
  // A VIP pass cannot be relabelled either.
  other.say({type:'badge',badge:'vip.'+until+'.'+sign})
  await settle()
  assert.equal(other.closed,false)
  assert.equal(admin.of('role').length,0,'altered and expired passes')
  admin.say({type:'badge',badge})
  await settle()
  const {name}=admin.of('welcome')[0]
  assert.deepEqual(other.of('role'),[{type:'role',name,role:'admin'}])
  assert.deepEqual(join(room).of('welcome')[0].roster.map(p=>p.role),['admin',undefined],'a later guest sees it too')
  assert.equal(fetched.mock.callCount(),1)
  const old=join(new City(null,{CHAT:'on'}))
  assert.equal(old.of('welcome')[0].badges,undefined)
})

test('a proven admin mutes and removes players, and nobody else can',async t=>{
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  const {ask}=account(),{badge}=(await ask(boss,'/session')).body,key=(await ask(null,'/badge-key')).body
  await ask(boss,'/roles',{email:'friend@example.com',role:'vip'})
  const vip=(await ask(friend,'/session')).body.badge
  t.mock.method(globalThis,'fetch',async()=>Response.json(key))
  const room=new City(null,{CHAT:'on',BADGE_KEY:site})
  const settle=()=>new Promise(r=>setTimeout(r,50))
  t.after(()=>{for(const s of [...room.peers.keys()])room.drop(s,'left')})
  const admin=join(room,'1.1.1.1'),loud=join(room,'2.2.2.2'),same=join(room,'2.2.2.2'),fan=join(room,'3.3.3.3'),home=join(room,'1.1.1.1')
  const name=(s:Socket)=>s.of('welcome')[0].name
  const act=(by:Socket,on:Socket,what:string)=>{
    by.say({type:'moderate',name:name(on),act:what})
    return by.of('moderated').at(-1) as unknown as {ok:boolean}
  }
  fan.say({type:'badge',badge:vip})
  await settle()
  for(const by of [loud,fan])for(const what of ['mute','remove'])assert.equal(act(by,admin,what).ok,false)
  assert.equal(act(admin,loud,'remove').ok,false,'before the pass is proven')
  admin.say({type:'badge',badge})
  await settle()
  assert.equal(act(admin,home,'remove').ok,false,'the ban would hit the admin too')
  assert.equal(act(admin,admin,'mute').ok,false)
  loud.say({type:'pose',seq:1,x:0,y:1,z:0,yaw:0,model:0,jump:false,nick:'Крикун'})
  assert.equal(act(admin,loud,'mute').ok,true)
  assert.equal(loud.of('muted').length,1)
  loud.say({type:'chat',id:1,text:'Чуєте?'})
  assert.equal((loud.of('reject').at(-1) as unknown as {reason:string}).reason,'muted')
  assert.equal(admin.of('chat').length,0)
  assert.ok(!JSON.stringify([...room.peers.values()].map(p=>p.pose)).includes('Крикун'),'the nickname goes too')
  same.say({type:'chat',id:1,text:'Привіт'})
  assert.equal(admin.of('chat').length,1,'a neighbour on the same address keeps the chat')
  const back=join(room,'2.2.2.2')
  back.say({type:'chat',id:1,text:'Я знову тут'})
  assert.equal(admin.of('chat').length,1,'coming back does not lift it')
  assert.equal(act(admin,fan,'remove').ok,true)
  assert.equal(fan.closed,true)
  const late=join(room,'3.3.3.3')
  assert.equal(late.closed,true)
  assert.equal(late.of('welcome').length,0)
  now+=30*60000+1
  assert.equal(join(room,'3.3.3.3').of('welcome').length,1)
  loud.say({type:'chat',id:2,text:'Вибачте'})
  assert.equal(admin.of('chat').length,2)
  // Off the list, no new pass: the power ends within the hour.
  now+=31*60000
  assert.equal(act(admin,loud,'mute').ok,false)
  // Speak before the first await: the idle timer sees the jump in time as well.
  loud.say({type:'chat',id:3,text:'Я тут'})
  const fresh=(await ask(boss,'/session')).body.badge
  admin.say({type:'badge',badge:fresh})
  await settle()
  assert.equal(act(admin,loud,'mute').ok,true,'a renewed pass works in the same session')
})
