import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import worker,{ChatHistory,City} from '../relay/public.js'

function setup(){
  const db=new DatabaseSync(':memory:')
  const history=new ChatHistory({storage:{sql:{exec(query:string,...args:unknown[]){
    const rows=db.prepare(query).all(...(args as never[])).map(r=>({...r}))
    return {toArray:()=>rows}
  }}}})
  const env={ORIGINS:'https://www.vltansky.com',CHAT:'on',CHAT_READ_HASH:createHash('sha256').update('secret').digest('hex'),
    HISTORY:{idFromName:(n:string)=>n,get:()=>({fetch:(url:string,init?:RequestInit)=>history.fetch(new Request(url,init))})}}
  const read=async(query='',headers:Record<string,string>={Authorization:'Bearer secret'})=>
    await worker.fetch(new Request('https://relay.example/chat-history'+query,{headers}),env as never) as Response
  return {env,db,read}
}
function join(room:City,name:string,pose?:object){
  const events:{type:string}[]=[],socket={send:(raw:string)=>events.push(JSON.parse(raw)),close(){}}
  room.peers.set(socket,{name,pose,id:0,frames:[],chats:[]})
  return {events,say:(id:number,text:string)=>room.receive(socket,JSON.stringify({type:'chat',id,text}))}
}
const settle=()=>new Promise(r=>setTimeout(r,20))

test('delivered messages are stored once with their author; rejected ones are not',async()=>{
  const {env,read}=setup(),room=new City(null,env),a=join(room,'Гість 1',{nick:'Оля'}),b=join(room,'Гість 2')
  a.say(1,'привіт')
  a.say(1,'привіт')
  a.say(2,'смерть українцям')
  await settle()
  b.say(1,'вітаю')
  await settle()
  const {items,next}=await (await read()).json()
  assert.equal(next,null)
  assert.ok(Math.abs(items[0].at-Date.now())<5000)
  assert.deepEqual(items.map(({at:_,...m}:{at:number})=>m),[
    {id:1,city:1,room:room.roomId,name:'Гість 1',nick:'Оля',text:'привіт'},
    {id:2,city:1,room:room.roomId,name:'Гість 2',nick:null,text:'вітаю'}])
})

test('history needs the token and is closed without a configured hash',async()=>{
  const {env,read}=setup()
  for(const headers of [{},{Authorization:'Bearer wrong'},{Authorization:'secret'},{Authorization:'Bearer '+env.CHAT_READ_HASH}] as Record<string,string>[]){
    const reply=await read('',headers)
    assert.equal(reply.status,401)
    assert.equal((await reply.json()).items,undefined)
  }
  env.CHAT_READ_HASH=''
  assert.equal((await read()).status,503)
})

test('paging reaches every message',async()=>{
  const {db,read}=setup()
  const add=db.prepare("INSERT INTO messages(at,city,room,name,text) VALUES(1,1,'r','Гість 1',?)")
  for(let i=1;i<=2001;i++)add.run('м'+i)
  const sizes:number[]=[]
  let after:number|null=0
  while(after!==null){
    const page:{items:{id:number}[],next:number|null}=await (await read('?after='+after)).json()
    sizes.push(page.items.length)
    after=page.next
  }
  assert.deepEqual(sizes,[1000,1000,1])
})

test('chat still reaches players when the history is down',async t=>{
  const errors=t.mock.method(console,'error',()=>{})
  const env={CHAT:'on',HISTORY:{idFromName:()=>'',get:()=>({fetch:async()=>{throw new Error('down')}})}}
  const room=new City(null,env),a=join(room,'Гість 1'),b=join(room,'Гість 2')
  a.say(1,'привіт')
  await settle()
  assert.equal(b.events.at(-1)?.type,'chat')
  assert.equal(errors.mock.callCount(),1)
})
