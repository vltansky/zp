import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import worker,{Requests} from '../relay/city.js'
import {csv,normalize,normalizeUpdate,statuses} from '../relay/requests.js'

const site='https://www.vltansky.com'
const local='http://localhost:5193'
// A Durable Object SQL cursor backed by a real in-memory SQLite.
function storage(){
  const db=new DatabaseSync(':memory:')
  return {sql:{exec(query:string,...args:unknown[]){
    const rows=db.prepare(query).all(...(args as never[])).map(r=>({...r}))
    return {toArray:()=>rows}
  }}}
}
function setup(token='secret',admin='admin-secret'){
  const requests=new Requests({storage:storage()})
  const sockets:Request[]=[]
  const env={
    ORIGINS:'http://localhost:5193,http://127.0.0.1:5193',CHAT:'on',REQUESTS_READ_TOKEN:token,REQUESTS_ADMIN_TOKEN:admin,
    REQUESTS:{idFromName:(n:string)=>n,get:()=>({fetch:(input:string,init?:RequestInit)=>requests.fetch(new Request(input,init))})},
    CITY:{idFromName:(n:string)=>n,get:()=>({fetch:(r:Request)=>{sockets.push(r);return new Response('city')}})}
  }
  const call=(path:string,init:RequestInit&{headers?:Record<string,string>}={})=>
    worker.fetch(new Request('https://zp-city.example'+path,init),env) as Promise<Response>
  const post=(body:unknown,headers:Record<string,string>={},ip='1.1.1.1')=>call('/api/change-requests',{method:'POST',
    body:typeof body==='string'?body:JSON.stringify(body),headers:{Origin:site,'content-type':'application/json','CF-Connecting-IP':ip,...headers}})
  const read=(query='',headers:Record<string,string>={Authorization:'Bearer secret'})=>call('/api/change-requests'+query,{headers})
  const update=(body:unknown,headers:Record<string,string>={Authorization:'Bearer admin-secret'})=>call('/api/change-requests',{method:'PATCH',
    body:typeof body==='string'?body:JSON.stringify(body),headers:{'content-type':'application/json',...headers}})
  return {env,call,post,read,update,sockets}
}
const sample={text:'  Тут бракує кіоску біля зупинки  ',inputMethod:'voice',lang:'uk-UA',playerName:'Гість 3',
  pos:{x:12.5,z:-34.25,lat:47.8503,lng:35.1102},heading:370,mode:'car',vehicleModel:'Таврія',district:'Правди, 6',street:'вулиця Правди',
  userAgent:'TestBrowser/1',clientVersion:'zp-1-map1-garage5'}

test('POST stores a normalized request and answers 201 with CORS for the site',async()=>{
  const {post,read}=setup()
  const response=await post(sample)
  assert.equal(response.status,201)
  assert.equal(response.headers.get('access-control-allow-origin'),site)
  const body=await response.json()
  assert.deepEqual(body,{ok:true,id:1})
  const page=await (await read()).json()
  assert.equal(page.items.length,1)
  const row=page.items[0]
  assert.equal(row.text,'Тут бракує кіоску біля зупинки')
  assert.match(row.created_at,/^\d{4}-\d\d-\d\dT/)
  assert.deepEqual({...row,created_at:undefined},{id:1,created_at:undefined,text:'Тут бракує кіоску біля зупинки',input_method:'voice',lang:'uk-UA',
    x:12.5,z:-34.25,lat:47.8503,lng:35.1102,heading:10,mode:'car',vehicle_model:'Таврія',place_label:'вулиця Правди · Правди, 6',
    player_name:'Гість 3',status:'new',user_agent:'TestBrowser/1',client_version:'zp-1-map1-garage5',
    audio_mime:null,audio_duration_sec:null,audio_size_bytes:null,screenshot_mime:null,screenshot_size_bytes:null,
    claimed_by:null,claimed_at:null,resolution:null})
})

test('POST validation rejects empty, oversized and malformed bodies, and defaults bad enums',async()=>{
  const {post,read}=setup()
  assert.equal((await post({...sample,text:'   '})).status,400)
  assert.equal((await post({...sample,text:7})).status,400)
  assert.equal((await post({...sample,text:'я'.repeat(2001)})).status,400)
  assert.equal((await post({...sample,text:'я'.repeat(2000)})).status,201)
  assert.equal((await post('{not json')).status,400)
  assert.equal((await post([1,2])).status,400)
  assert.equal((await post('x'.repeat(600000))).status,413)
  const odd=await post({text:'ok',inputMethod:'telepathy',lang:'<script>',mode:'plane',heading:'north',
    pos:{x:Infinity,z:1e9,lat:200,lng:'35'},playerName:'a‮b\n'.repeat(40),district:42})
  assert.equal(odd.status,201)
  const [row]=(await (await read()).json()).items
  assert.equal(row.input_method,'text')
  assert.equal(row.lang,'uk')
  assert.equal(row.mode,'foot')
  assert.deepEqual([row.x,row.z,row.lat,row.lng,row.heading,row.place_label],[null,null,null,null,null,null])
  assert.ok([...row.player_name].length<=60&&!/[‮\n]/.test(row.player_name))
  assert.equal(normalize({text:'a\r\nb\u0000'}).row?.text,'a\nb')
})

test('preflight, disallowed origin and unknown methods',async()=>{
  const {call,post}=setup()
  const preflight=await call('/api/change-requests',{method:'OPTIONS',headers:{Origin:'https://vltansky.com'}})
  assert.equal(preflight.status,204)
  assert.equal(preflight.headers.get('access-control-allow-origin'),'https://vltansky.com')
  assert.match(preflight.headers.get('access-control-allow-methods')!,/POST.*GET.*OPTIONS/)
  assert.match(preflight.headers.get('access-control-allow-headers')!,/content-type.*authorization/)
  assert.equal((await call('/api/change-requests',{method:'OPTIONS',headers:{Origin:local}})).status,204)
  assert.equal((await call('/api/change-requests',{method:'OPTIONS',headers:{Origin:'https://evil.example'}})).status,403)
  const evil=await post(sample,{Origin:'https://evil.example'})
  assert.equal(evil.status,403)
  assert.equal(evil.headers.get('access-control-allow-origin'),null)
  assert.equal((await post(sample,{Origin:'https://vltansky.com.evil.example'})).status,403)
  assert.equal((await call('/api/change-requests',{method:'POST',body:JSON.stringify(sample)})).status,403,'no Origin')
  assert.equal((await call('/api/change-requests',{method:'DELETE',headers:{Origin:site}})).status,405)
})

test('reading needs the bearer secret, and is unavailable without one',async()=>{
  const {read,post}=setup()
  await post(sample)
  assert.equal((await read('',{})).status,401)
  assert.equal((await read('',{Authorization:'Bearer wrong'})).status,401)
  assert.equal((await read('',{Authorization:'Bearer secretx'})).status,401)
  assert.equal((await read('',{Authorization:'secret'})).status,401)
  const closed=setup('')
  await closed.post(sample)
  assert.equal((await closed.read()).status,503)
  assert.equal((await closed.read('',{Authorization:'Bearer undefined'})).status,503)
})

test('listing is newest first with limit, before and status filters, and CSV export',async()=>{
  const {post,read}=setup()
  for(let i=1;i<=5;i++)assert.equal((await post({...sample,text:'запит '+i},{},'10.0.0.'+i)).status,201)
  await post({...sample,text:'=HYPERLINK("x")',district:'кома, "лапки"'},{},'10.0.0.9')
  const first=await (await read('?limit=2')).json()
  assert.deepEqual(first.items.map((r:{id:number})=>r.id),[6,5])
  assert.equal(first.next,5)
  const second=await (await read('?limit=2&before=5')).json()
  assert.deepEqual(second.items.map((r:{text:string})=>r.text),['запит 4','запит 3'])
  assert.equal((await (await read('?limit=999')).json()).items.length,6)
  assert.equal((await (await read('?status=done')).json()).items.length,0)
  assert.equal((await (await read('?status=new')).json()).items.length,6)
  const file=await read('?format=csv&limit=1')
  assert.match(file.headers.get('content-type')!,/^text\/csv/)
  assert.match(file.headers.get('content-disposition')!,/attachment/)
  const text=await file.text()
  const [header,row]=text.replace('﻿','').trim().split('\r\n')
  assert.ok(header.startsWith('id,created_at,text,input_method'))
  assert.ok(row.startsWith('6,'))
  assert.ok(row.includes('"\'=HYPERLINK(""x"")"'),'formula neutralized and quotes escaped')
  assert.equal(csv([{id:1,text:'a\nb'}]).split('\r\n')[1].split(',')[2],'"a\nb"')
})

test('each address gets 10 requests per 10 minutes',async()=>{
  const {post}=setup()
  for(let i=0;i<10;i++)assert.equal((await post(sample)).status,201)
  const blocked=await post(sample)
  assert.equal(blocked.status,429)
  assert.equal(blocked.headers.get('access-control-allow-origin'),site)
  assert.equal((await post(sample,{},'2.2.2.2')).status,201,'other address unaffected')
})

test('the WebSocket relay keeps its exact origin rule',async()=>{
  const {call,sockets}=setup()
  const upgrade={Upgrade:'websocket'}
  assert.equal((await call('/?v=1',{headers:{...upgrade,Origin:site}})).status,403,'site origin is not added for sockets')
  assert.equal((await call('/?v=1',{headers:upgrade})).status,403)
  assert.equal((await call('/?v=1',{headers:{Origin:local}})).status,426)
  assert.equal(await (await call('/?v=1',{headers:{...upgrade,Origin:local}})).text(),'city')
  assert.equal(sockets.length,1)
})

const voice=(bytes:Uint8Array,mime='audio/webm;codecs=opus')=>({dataUrl:'data:'+mime+';base64,'+Buffer.from(bytes).toString('base64'),
  mime:'audio/webm',durationSec:4.2,sizeBytes:bytes.length})

test('a voice note is stored with its type, length and size; alone it is a whole request',async()=>{
  const {post,read}=setup()
  const bytes=Uint8Array.from({length:180_000},(_,i)=>i%251)
  assert.equal((await post({...sample,text:'',audio:voice(bytes)})).status,201)
  assert.equal((await post({...sample,text:'Ось голосове',audio:voice(bytes.subarray(0,1000),'audio/mp4')})).status,201)
  const list=(await (await read()).json()).items
  assert.deepEqual(list.map((r:Record<string,unknown>)=>[r.text,r.audio_mime,r.audio_duration_sec,r.audio_size_bytes,'audio_data_url' in r]),
    [['Ось голосове','audio/mp4',4.2,1000,false],['','audio/webm',4.2,180_000,false]],'plain listing leaves the audio out')
  const full=(await (await read('?audio=1&limit=100')).json())
  assert.equal(full.items.length,2)
  assert.deepEqual(new Uint8Array(Buffer.from(full.items[1].audio_data_url.split(',')[1],'base64')),bytes,'stored byte for byte')
  assert.equal(full.items[1].audio_data_url.split(',')[0],'data:audio/webm;codecs=opus;base64')
  const sheet=await (await read('?format=csv&audio=1')).text()
  assert.ok(sheet.split('\r\n')[0].endsWith(',audio_mime,audio_duration_sec,audio_size_bytes,screenshot_mime,screenshot_size_bytes,claimed_by,claimed_at,resolution'))
  assert.ok(!sheet.includes('base64'),'CSV keeps only the audio facts')
})

test('voice notes must be real base64 audio under the cap',async()=>{
  const {post}=setup()
  for(const audio of [{dataUrl:'data:text/html;base64,PGI+'},{dataUrl:'data:audio/webm,raw'},{dataUrl:'data:audio/webm;base64,@@@'},'x',
    {dataUrl:7}])
    assert.equal((await post({...sample,text:'',audio})).status,400,JSON.stringify(audio))
  assert.equal((await post({...sample,audio:voice(new Uint8Array(255_001))})).status,400)
  assert.deepEqual(normalize({...sample,audio:voice(new Uint8Array(255_000))}).row?.audio_size_bytes,255_000)
  assert.equal(normalize({...sample,text:' ',audio:null}).error,'Порожній запит')
  assert.equal(normalize({...sample,audio:{...voice(new Uint8Array(3)),durationSec:1e9}}).row?.audio_duration_sec,null)
})

const still=(bytes:Uint8Array,mime='image/jpeg')=>({dataUrl:'data:'+mime+';base64,'+Buffer.from(bytes).toString('base64'),mime,sizeBytes:bytes.length})

test('a screenshot is stored with the voice note and returned only with the media',async()=>{
  const {post,read}=setup()
  const audioBytes=Uint8Array.from({length:255_000},(_,i)=>i%253),shotBytes=Uint8Array.from({length:100_000},(_,i)=>i%241)
  const body=JSON.stringify({...sample,text:'я'.repeat(2000),audio:voice(audioBytes),screenshot:still(shotBytes)})
  assert.ok(body.length<524288,'the largest allowed request fits the body cap: '+body.length)
  assert.equal((await post({...sample,text:'я'.repeat(2000),audio:voice(audioBytes),screenshot:still(shotBytes)})).status,201)
  const plain=(await (await read()).json()).items[0]
  assert.deepEqual([plain.screenshot_mime,plain.screenshot_size_bytes,'screenshot_data_url' in plain],['image/jpeg',100_000,false])
  const full=(await (await read('?audio=1')).json()).items[0]
  assert.deepEqual(new Uint8Array(Buffer.from(full.screenshot_data_url.split(',')[1],'base64')),shotBytes,'stored byte for byte')
  assert.ok(!(await (await read('?format=csv')).text()).includes('base64'))
})

test('screenshots must be base64 JPEG, WebP or PNG under the cap',async()=>{
  const {post}=setup()
  for(const screenshot of [{dataUrl:'data:image/svg+xml;base64,PHN2Zz4='},{dataUrl:'data:audio/webm;base64,AAAA'},{dataUrl:'data:image/jpeg,raw'},'x',{dataUrl:7}])
    assert.equal((await post({...sample,screenshot})).status,400,JSON.stringify(screenshot))
  assert.equal(normalize({...sample,screenshot:still(new Uint8Array(100_001))}).error,'Знімок завеликий')
  assert.equal(normalize({...sample,screenshot:still(new Uint8Array(5),'image/webp')}).row?.screenshot_mime,'image/webp')
  assert.equal(normalize({...sample,text:'',screenshot:still(new Uint8Array(5))}).error,'Порожній запит','a picture alone says nothing')
  assert.equal(normalize({...sample,screenshot:null}).row?.screenshot_mime,undefined)
})

test('an older requests table gains the audio columns on start',async()=>{
  const db=storage()
  db.sql.exec(`CREATE TABLE requests(id INTEGER PRIMARY KEY AUTOINCREMENT,created_at TEXT NOT NULL,text TEXT NOT NULL,input_method TEXT NOT NULL,
    lang TEXT NOT NULL,x REAL,z REAL,lat REAL,lng REAL,heading REAL,mode TEXT NOT NULL,vehicle_model TEXT,place_label TEXT,player_name TEXT,
    status TEXT NOT NULL DEFAULT 'new',user_agent TEXT,client_version TEXT)`)
  db.sql.exec(`INSERT INTO requests(created_at,text,input_method,lang,mode) VALUES('2026-12-18T00:00:00Z','old','text','uk','foot')`)
  const requests=new Requests({storage:db})
  new Requests({storage:db})
  const cols=db.sql.exec('PRAGMA table_info(requests)').toArray().map(c=>(c as {name:string}).name)
  assert.deepEqual(cols.slice(-10),['audio_data_url','audio_mime','audio_duration_sec','audio_size_bytes','screenshot_data_url','screenshot_mime','screenshot_size_bytes',
    'claimed_by','claimed_at','resolution'])
  const response=await requests.fetch(new Request('https://requests/insert',{method:'POST',body:JSON.stringify({ip:'1',row:normalize({...sample,audio:voice(new Uint8Array(9))}).row})}))
  assert.equal(response.status,201)
  assert.deepEqual(requests.list(new URLSearchParams('audio=1')).items.map((r:Record<string,unknown>)=>[r.text,r.audio_size_bytes]),[['Тут бракує кіоску біля зупинки',9],['old',null]])
})

test('a table with the audio columns but no claim gains claimed_by, claimed_at and resolution and keeps its rows',async()=>{
  const db=storage()
  db.sql.exec(`CREATE TABLE requests(id INTEGER PRIMARY KEY AUTOINCREMENT,created_at TEXT NOT NULL,text TEXT NOT NULL,input_method TEXT NOT NULL,
    lang TEXT NOT NULL,x REAL,z REAL,lat REAL,lng REAL,heading REAL,mode TEXT NOT NULL,vehicle_model TEXT,place_label TEXT,player_name TEXT,
    status TEXT NOT NULL DEFAULT 'new',user_agent TEXT,client_version TEXT,audio_data_url TEXT,audio_mime TEXT,audio_duration_sec REAL,
    audio_size_bytes INTEGER,screenshot_data_url TEXT,screenshot_mime TEXT,screenshot_size_bytes INTEGER)`)
  db.sql.exec(`INSERT INTO requests(created_at,text,input_method,lang,mode,status) VALUES('2026-12-18T00:00:00Z','old','text','uk','foot','reviewed')`)
  const requests=new Requests({storage:db})
  const cols=db.sql.exec('PRAGMA table_info(requests)').toArray().map(c=>(c as {name:string}).name)
  assert.deepEqual(cols.slice(-3),['claimed_by','claimed_at','resolution'])
  assert.equal(cols.length,new Set(cols).size,'no column added twice')
  const [old]=requests.list(new URLSearchParams()).items
  assert.deepEqual([old.text,old.status,old.claimed_by,old.claimed_at,old.resolution],['old','reviewed',null,null,null])
  assert.equal((await requests.update({id:1,set:{status:'done',resolution:'abc123'},expect:{}})).status,200)
  assert.equal(requests.list(new URLSearchParams('status=done')).items[0].resolution,'abc123')
})

test('players cannot set status or claim fields on insert',async()=>{
  const {post,read}=setup()
  assert.equal((await post({...sample,status:'done',claimed_by:'mallory',claimedBy:'mallory',resolution:'x',claimed_at:'2026-01-01T00:00:00Z'})).status,201)
  const [row]=(await (await read()).json()).items
  assert.deepEqual([row.status,row.claimed_by,row.claimed_at,row.resolution],['new',null,null,null])
})

test('PATCH claims, releases and closes a request with the admin token only',async()=>{
  const {post,read,update}=setup()
  await post(sample)
  const at='2026-12-19T10:00:00.000Z'
  for(const headers of [{},{Authorization:'Bearer secret'},{Authorization:'Bearer admin-secretx'},{Authorization:'admin-secret'}])
    assert.equal((await update({id:1,status:'done'},headers)).status,401,JSON.stringify(headers)+': the read token does not write')
  const claimed=await update({id:1,status:'in_progress',claimed_by:'claude-ws2',claimed_at:at,expect:{status:'new'}})
  assert.equal(claimed.status,200)
  const {item}=await claimed.json()
  assert.deepEqual([item.status,item.claimed_by,item.claimed_at,'audio_data_url' in item],['in_progress','claude-ws2',at,false])
  const listed=(await (await read('?status=in_progress')).json()).items
  assert.deepEqual(listed.map((r:Record<string,unknown>)=>[r.id,r.claimed_by]),[[1,'claude-ws2']])
  assert.equal((await (await read('?status=new')).json()).items.length,0)
  const conflict=await update({id:1,status:'in_progress',claimed_by:'zp-bot',claimed_at:at,expect:{status:'new'}})
  assert.equal(conflict.status,409,'the second claim loses')
  assert.deepEqual((await conflict.json()).item,{id:1,status:'in_progress',claimed_by:'claude-ws2',claimed_at:at,resolution:null})
  assert.equal((await update({id:1,status:'new',claimed_by:'',claimed_at:null,expect:{claimed_by:'zp-bot'}})).status,409,'only the holder releases')
  const released=await (await update({id:1,status:'new',claimed_by:'',claimed_at:'',expect:{claimed_by:'claude-ws2'}})).json()
  assert.deepEqual([released.item.status,released.item.claimed_by,released.item.claimed_at],['new',null,null])
  assert.equal((await update({id:1,status:'in_progress',claimed_by:'zp-bot',claimed_at:at,expect:{status:'new',claimed_by:null}})).status,200)
  const done=await (await update({id:1,status:'done',resolution:'shipped in 452dac3'})).json()
  assert.deepEqual([done.item.status,done.item.claimed_by,done.item.resolution],['done','zp-bot','shipped in 452dac3'],'closing keeps the claim')
  assert.equal((await update({id:99,status:'done'})).status,404)
  const csvText=await (await read('?format=csv')).text()
  assert.ok(csvText.split('\r\n')[0].endsWith(',claimed_by,claimed_at,resolution'))
  assert.ok(csvText.includes('zp-bot,2026-12-19T10:00:00.000Z,shipped in 452dac3'))
})

test('PATCH validates the update and is closed without the admin secret',async()=>{
  const {update,post}=setup()
  await post(sample)
  assert.deepEqual(statuses,['new','in_progress','reviewed','done','archived'])
  for(const bad of [{id:1,status:'wip'},{id:'1',status:'done'},{id:0,status:'done'},{id:1},{id:1,claimed_by:7},{id:1,claimed_at:'yesterday'},
    {id:1,status:'done',expect:{status:'finished'}},{id:1,status:'done',expect:[1]},[1],'{nope'])
    assert.equal((await update(bad)).status,400,JSON.stringify(bad))
  assert.equal((await update('x'.repeat(9000))).status,413)
  assert.equal(normalizeUpdate({id:1,claimed_by:'a\u202eb\n'.repeat(30)}).update?.set.claimed_by?.length,60)
  assert.deepEqual(normalizeUpdate({id:2,resolution:''}).update,{id:2,set:{resolution:null},expect:{}})
  const closed=setup('secret','')
  assert.equal((await closed.update({id:1,status:'done'})).status,503)
  assert.equal((await closed.update({id:1,status:'done'},{Authorization:'Bearer undefined'})).status,503)
})
