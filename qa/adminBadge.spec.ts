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
    publicOrigin:()=>site,currentMember:async()=>member,owners:['boss@example.com'],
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

test('only the owner edits the admin list, and only a confirmed email gets the role',async()=>{
  const {ask,emails,rows}=account()
  const owner=(await ask(boss,'/session')).body
  assert.equal(owner.owner,true)
  assert.match(owner.badge,/^\d{13}\.[\w-]{86}$/)
  assert.deepEqual((await ask(friend,'/session')).body,{member:friend})
  for(const as of [friend,null])for(const body of [undefined,{email:'friend@example.com',admin:true}])
    assert.equal((await ask(as,'/admins',body)).status,as?403:401)
  assert.equal((await ask(boss,'/admins',{email:'nonsense',admin:true})).status,400)
  assert.deepEqual((await ask(boss,'/admins',{email:' Friend@Example.com ',admin:true})).body,{emails:['friend@example.com']})
  const now=(await ask(friend,'/session')).body
  assert.equal(now.admin,true)
  assert.equal(now.owner,undefined)
  assert.equal((await ask(friend,'/admins')).status,403)
  // Wix has not confirmed the address any more.
  emails[friend]=''
  assert.deepEqual((await ask(friend,'/session')).body,{member:friend})
  emails[friend]='friend@example.com'
  await ask(boss,'/admins',{email:'friend@example.com',admin:false})
  assert.deepEqual((await ask(friend,'/session')).body,{member:friend})
  assert.equal('d' in (await ask(null,'/badge-key')).body,false,'the private key stays on the site')
  // A broken role lookup still signs the player in.
  rows.set('zp-badge-key',{profile:{secret:'broken'}})
  assert.deepEqual((await ask(boss,'/session')).body,{member:boss})
})

type Wire={type:string,name:string,badges?:true,roster:{name:string,admin?:true}[]}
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
function join(room:City){
  const real=globalThis.Response,socket=new Socket()
  Object.assign(globalThis,{WebSocketPair:class{0=new Socket();1=socket},Response:class{}})
  try{room.fetch({url:`https://relay/?v=${revision}`,headers:{get:()=>'1.1.1.1'}} as unknown as Request)}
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
  const [until,sign]=badge.split('.')
  other.say({type:'pose',seq:1,x:0,y:1,z:0,yaw:0,model:0,jump:false,admin:true})
  other.say({type:'badge',badge:Number(until)+1000+'.'+sign})
  other.say({type:'badge',badge:'1000000000000.'+sign})
  await settle()
  assert.equal(other.closed,false)
  assert.equal(admin.of('admin').length,0,'altered and expired passes')
  admin.say({type:'badge',badge})
  await settle()
  const {name}=admin.of('welcome')[0]
  assert.deepEqual(other.of('admin'),[{type:'admin',name}])
  assert.deepEqual(join(room).of('welcome')[0].roster.map(p=>p.admin),[true,undefined],'a later guest sees it too')
  assert.equal(fetched.mock.callCount(),1)
  const old=join(new City(null,{CHAT:'on'}))
  assert.equal(old.of('welcome')[0].badges,undefined)
})
