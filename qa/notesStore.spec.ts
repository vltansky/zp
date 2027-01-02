import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import worker,{daily,perAddress,Notes} from '../relay/notes.js'
import {claimRequest,getRequest,listRequests,notesApi,removeRequest,setStatus} from '../skills/zp-change-requests/fetch.mjs'
import {payload,relaySink,requestsDestination,spot,submit} from '../src/changeRequests.ts'

const origin='https://www.vltansky.com'
function setup(){
  const db=new DatabaseSync(':memory:')
  const notes=new Notes({storage:{sql:{exec(query:string,...args:unknown[]){const rows=db.prepare(query).all(...(args as never[])).map(r=>({...r}));return {toArray:()=>rows}}}}})
  const env={ORIGINS:origin,NOTES_TOKEN:'secret',AUDIENCE:'a',REPOSITORY_ID:'1',WORKFLOW:'w',NOTES:{idFromName:(n:string)=>n,get:()=>({fetch:(u:string,i?:RequestInit)=>notes.fetch(new Request(u,i))})}}
  const call=(headers:Record<string,string>)=>((url:string,init?:RequestInit)=>worker.fetch(new Request(url,{...init,headers:{...init?.headers as object,...headers}}),env as never)) as typeof fetch
  return {db,env,player:call({Origin:origin,'CF-Connecting-IP':'1.1.1.1'}),agent:call({})}
}
const body=payload('Лавка','text',spot({x:74.8,z:-111.18,yaw:0,drive:true},'Таврія','вулиця Правди'),'uk',{playerName:'Козак',userAgent:'UA',screenshot:{dataUrl:'data:image/jpeg;base64,AAAA',mime:'image/jpeg',sizeBytes:3}})
// The address the page itself carries.
const meta=/name="zp-requests" content="([^"]+)"/.exec(readFileSync('index.html','utf8'))![1]

test('a note travels from the game to the scripts that file issues',async()=>{
  const {player,agent,db}=setup(),io={key:'secret',send:agent}
  const to=requestsDestination(new URL(origin+'/zp/'),meta)!
  assert.equal(to.kind,'relay')
  assert.equal(meta,notesApi)
  const sent=await submit(relaySink((to as {endpoint:string}).endpoint),body,undefined,player)
  assert.equal(sent.state,'sent')
  const id=(sent as {id:string}).id
  assert.match(id,/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/,'the id finds the issue')
  const [note]=await listRequests({status:'new',limit:5,audio:false,screenshot:false},io)
  assert.equal(note.id,id)
  assert.deepEqual([note.text,note.playerName,note.userAgent,note.placeLabel,note.vehicleModel,note.screenshotDataUrl,note.screenshotSizeBytes,Math.round(note.x)],['Лавка','Козак','UA','вулиця Правди','Таврія','data:image/jpeg;base64,AAAA',3,75])
  assert.ok(Date.parse(note.createdDate)>0)
  await claimRequest(id,{by:'agent',...io})
  await setStatus(id,'reviewed',{note:'https://issue',...io})
  assert.deepEqual(await listRequests({status:'new',limit:5},io),[])
  const after=await getRequest(id,io)
  assert.deepEqual([after.status,after.claimedBy,after.resolution,after.screenshotDataUrl],['reviewed','agent','https://issue','data:image/jpeg;base64,AAAA'])
  await removeRequest(id,io)
  assert.equal(db.prepare('SELECT count(*) n FROM notes').get()!.n,0)
})

test('players only add, within limits; only the owner or the job reads',async()=>{
  const {player,agent,env,db}=setup(),post=(data:unknown,send=player)=>send(notesApi+'/api/change-requests',{method:'POST',body:JSON.stringify(data)})
  assert.equal((await post(body,agent)).status,403)
  assert.equal((await post({text:''})).status,400)
  assert.equal((await post({...body,status:'done',id:'x'})).status,201)
  assert.equal(db.prepare('SELECT status FROM notes').get()!.status,'new')
  // Pages before the sender id share only the address ceiling.
  for(let i=0;i<perAddress.window-1;i++)await post(body)
  assert.equal((await post(body)).status,429)
  for(const headers of [{},{authorization:'Bearer wrong'}])assert.equal((await agent(notesApi+'/items/query',{method:'POST',headers,body:'{}'})).status,401)
  assert.equal((await player(notesApi+'/api/change-requests')).status,405)
  env.NOTES_TOKEN=''
  assert.equal((await agent(notesApi+'/items/query',{method:'POST',headers:{authorization:'Bearer '},body:'{}'})).status,401)
})

test('an import keeps ids, dates and statuses and never overwrites',async()=>{
  const {agent}=setup(),io={key:'secret',send:agent}
  const load=async(items:unknown)=>(await agent(notesApi+'/items/import',{method:'POST',headers:{authorization:'Bearer secret'},body:JSON.stringify({items})})).json()
  const old={id:'a1',created:'2026-12-19T10:00:00Z',data:{text:'стара',status:'reviewed',resolution:'u'}}
  assert.deepEqual(await load([old,{...old,id:'a2',created:'2026-12-20T10:00:00Z'}]),{added:2})
  await setStatus('a1','done',io)
  assert.deepEqual(await load([old]),{added:0})
  const list=await listRequests({limit:5},io)
  assert.deepEqual(list.map((r:{id:string,status:string,createdDate:string})=>[r.id,r.status,r.createdDate]),[['a2','reviewed','2026-12-20T10:00:00.000Z'],['a1','done','2026-12-19T10:00:00.000Z']])
  assert.equal((await load([{id:'b',created:'never',data:{}}])).added,0)
})

const uuid=(n:number)=>'00000000-0000-4000-8000-'+n.toString(16).padStart(12,'0')

test('players behind one address each have their own share, and one player is still limited',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2027,0,2,12,0)})
  t.mock.method(console,'log',()=>{})
  const {agent,db}=setup()
  const post=async(sender:string|undefined,ip='203.0.113.7')=>(await agent(notesApi+'/api/change-requests',{method:'POST',headers:{Origin:origin,'CF-Connecting-IP':ip},body:JSON.stringify(sender?{...body,sender}:body)})).status
  // Andrey Sora and neighbours on one address: each sends up to the player's share.
  for(let who=1;who<=3;who++){
    for(let i=0;i<30;i++)assert.equal(await post(uuid(who)),201)
    assert.equal(await post(uuid(who)),429,'the 31st note of one player in ten minutes')
  }
  // One player cannot get more by changing the id: the address stops at its ceiling.
  let ok=90
  for(let who=4;ok<perAddress.window&&who<20;who++)for(let i=0;i<30;i++)if(await post(uuid(who))===201)ok++
  assert.equal(ok,perAddress.window)
  assert.equal(await post(uuid(99)),429)
  assert.equal(await post(undefined),429,'an older page on that address meets the same ceiling')
  assert.equal(await post(uuid(100),'203.0.113.8'),201,'another address is free')
  // The id is not kept with the note.
  for(const {data} of db.prepare('SELECT data FROM notes').all())assert.equal(JSON.parse(data).sender,undefined)
  t.mock.timers.tick(600001)
  assert.equal(await post(uuid(1)),201,'ten minutes later the player writes again')
})

test('a home network counts as one sender, and a day has an end',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2027,0,2,0,1)})
  t.mock.method(console,'log',()=>{})
  const {agent,db}=setup()
  const post=async(ip:string)=>(await agent(notesApi+'/api/change-requests',{method:'POST',headers:{Origin:origin,'CF-Connecting-IP':ip},body:JSON.stringify(body)})).status
  const many=async(n:number,ip:(i:number)=>string)=>{let ok=0;for(let i=0;i<n;i++)if(await post(ip(i))===201)ok++;return ok}
  assert.equal(await many(perAddress.window+5,i=>'2001:db8:1:2::'+i.toString(16)),perAddress.window)
  assert.equal(await post('2001:db8:1:3::1'),201,'the neighbours still write')
  let total=perAddress.window
  for(let i=0;i<9;i++){t.mock.timers.tick(600001);total+=await many(perAddress.window+2,i=>'2001:db8:1:2::'+i)}
  assert.equal(total,perAddress.day)
  db.exec('UPDATE today SET n='+daily.all)
  assert.equal(await post('9.9.9.9'),429)
  db.exec('UPDATE today SET n=0,bytes='+daily.bytes)
  assert.equal(await post('9.9.9.9'),429)
  t.mock.timers.tick(86400000)
  assert.equal(await post('9.9.9.9'),201,'a new day starts from zero')
  assert.equal(await post('2001:db8:1:2::1'),201)
})
