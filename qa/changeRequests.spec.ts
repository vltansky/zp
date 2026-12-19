import {test} from 'node:test'
import assert from 'node:assert/strict'
import {appendDictation,compose,flush,geo,loadDraft,mergeMethod,outbox,payload,placeLine,relaySink,requestKey,requestsDestination,saveDraft,spot,submit,
  type Payload} from '../src/changeRequests.ts'

function memory(){
  const data=new Map<string,string>()
  return {data,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)},removeItem:(k:string)=>{data.delete(k)}}
}
function server(...statuses:number[]){
  const calls:{url:string,body:Payload}[]=[]
  const send=(async(url:string,init:RequestInit)=>{
    calls.push({url,body:JSON.parse(init.body as string)})
    const status=statuses.length>1?statuses.shift()!:statuses[0]
    if(status===0)throw new TypeError('Failed to fetch')
    return new Response(JSON.stringify(status===201?{ok:true,id:calls.length}:{ok:false,error:status===400?'Порожній запит':undefined}),{status})
  }) as typeof fetch
  return {calls,send}
}
const key=(code:string,extra:Partial<Parameters<typeof requestKey>[0]>={})=>({code,shiftKey:false,ctrlKey:false,altKey:false,metaKey:false,
  repeat:false,isComposing:false,target:{matches:()=>false},...extra})
const scene={open:false,chooser:false,loading:false,paused:false,photo:false,otherDialog:false}
const field={matches:(q:string)=>q.includes('textarea')}

test('I opens the panel only from free play, Tab no longer does',()=>{
  assert.equal(requestKey(key('KeyI'),scene),'open')
  assert.equal(requestKey(key('KeyI',{shiftKey:true}),scene),'open','Shift+I while running still opens it')
  for(const extra of [{repeat:true},{ctrlKey:true},{altKey:true},{metaKey:true},{isComposing:true},{target:field},
    {target:{isContentEditable:true}}])
    assert.equal(requestKey(key('KeyI',extra),scene),'pass',JSON.stringify(extra))
  for(const flag of ['chooser','loading','paused','photo','otherDialog'])
    assert.equal(requestKey(key('KeyI'),{...scene,[flag]:true}),'pass',flag+' keeps its own I')
  assert.equal(requestKey(key('Tab'),scene),'pass','Tab is browser focus navigation')
  assert.equal(requestKey(key('KeyT'),scene),'pass')
  assert.equal(requestKey(key('Escape'),scene),'pass')
})

test('inside the panel Escape closes, Enter sends, Shift+Enter is a new line, I types, other keys stay out of the game',()=>{
  const open={...scene,open:true,paused:true}
  assert.equal(requestKey(key('Escape',{target:field}),open),'close')
  for(const extra of [{target:field},{},{shiftKey:true,target:field},{repeat:true}])
    assert.equal(requestKey(key('KeyI',extra),open),'swallow','I neither closes nor reopens: '+JSON.stringify(extra))
  assert.equal(requestKey(key('Enter'),open),'submit','Enter sends while recording')
  assert.equal(requestKey(key('Enter',{target:field}),open),'submit','Enter in the text field sends too')
  assert.equal(requestKey(key('NumpadEnter'),open),'submit')
  assert.equal(requestKey(key('Enter',{ctrlKey:true}),open),'submit')
  assert.equal(requestKey(key('NumpadEnter',{metaKey:true}),open),'submit')
  assert.equal(requestKey(key('Enter',{shiftKey:true,target:field}),open),'swallow','Shift+Enter types a new line')
  assert.equal(requestKey(key('Enter',{shiftKey:true}),open),'submit','outside the text field Shift+Enter still sends')
  assert.equal(requestKey(key('Enter',{repeat:true}),open),'swallow','a held Enter does not send')
  assert.equal(requestKey(key('Enter',{isComposing:true}),open),'swallow','IME keeps its Enter')
  for(const code of ['KeyW','ArrowUp','KeyM','KeyV','KeyT','Space','KeyE'])assert.equal(requestKey(key(code),open),'swallow',code)
  assert.equal(requestKey(key('Tab',{target:field}),open),'pass','Tab walks the form')
  assert.equal(requestKey(key('Tab',{shiftKey:true}),open),'pass','Shift+Tab walks the form')
  assert.equal(requestKey(key('Escape',{isComposing:true}),open),'swallow','IME keeps its Escape')
})

test('coordinates convert back to the latitude and longitude used by data/prepare.py',()=>{
  assert.deepEqual(geo(0,0),{lat:47.85,lng:35.11})
  const lon=35.1395,lat=47.8378,x=(lon-35.11)*74800,z=(47.85-lat)*111180
  const back=geo(x,z)
  assert.ok(Math.abs(back.lat-lat)<1e-6&&Math.abs(back.lng-lon)<1e-6)
})

test('the attached spot records mode, heading, vehicle and place',()=>{
  const car=spot({x:100.456,z:-200.123,yaw:-Math.PI/2,drive:true},'Таврія','вулиця Правди','Правди, 6')
  assert.deepEqual({...car,lat:undefined,lng:undefined},{x:100.46,z:-200.12,lat:undefined,lng:undefined,heading:270,mode:'car',
    vehicleModel:'Таврія',street:'вулиця Правди',district:'Правди, 6'})
  assert.deepEqual([car.lat,car.lng],[geo(100.456,-200.123).lat,geo(100.456,-200.123).lng])
  const foot=spot({x:0,z:0,yaw:Math.PI*4.5,drive:false},'Таврія','Соборний проспект','Соборний проспект')
  assert.equal(foot.mode,'foot')
  assert.equal(foot.vehicleModel,undefined)
  assert.equal(foot.heading,90)
  assert.equal(foot.district,undefined,'the HUD repeats the street')
  assert.equal(spot({x:0,z:0,yaw:0,drive:false,trip:{}}).vehicleModel,'Автобус')
  assert.equal(placeLine(car),'вулиця Правди · Правди, 6 · авто Таврія · x 100, z -200 · '+car.lat.toFixed(5)+', '+car.lng.toFixed(5))
  assert.match(placeLine(spot({x:0,z:0,yaw:0,drive:false})),/^Запоріжжя · пішки · x 0, z 0 · 47\.85000, 35\.11000$/)
})

test('payload carries the text, method, position and mode the panel captured',()=>{
  const s=spot({x:12,z:-34,yaw:0,drive:true},'Самара','вулиця Правди')
  const body=payload('  Додайте лавку  ','mixed',s,'ru-RU',{userAgent:'UA',clientVersion:'v1'})
  assert.deepEqual(body,{text:'Додайте лавку',inputMethod:'mixed',lang:'ru-RU',pos:{x:12,z:-34,lat:s.lat,lng:s.lng},heading:0,mode:'car',
    vehicleModel:'Самара',street:'вулиця Правди',userAgent:'UA',clientVersion:'v1'})
})

test('typing and dictation combine into one input method',()=>{
  assert.equal(mergeMethod(undefined,'text'),'text')
  assert.equal(mergeMethod('voice','voice'),'voice')
  assert.equal(mergeMethod('text','voice'),'mixed')
  assert.equal(mergeMethod('mixed','text'),'mixed')
  assert.equal(appendDictation('','  лавка '),'лавка')
  assert.equal(appendDictation('Додайте','лавку'),'Додайте лавку')
  assert.equal(appendDictation('Додайте\n','лавку'),'Додайте\nлавку')
  assert.equal(appendDictation('Додайте','  '),'Додайте')
})

test('a relay from ?requests= or the meta tag wins, otherwise the Wix CMS, never from QA or the file',()=>{
  const page=(q='',base='https://www.vltansky.com/zp/')=>new URL(base+q)
  const relay=(endpoint:string)=>({kind:'relay',endpoint})
  assert.deepEqual(requestsDestination(page(),''),{kind:'wix'})
  assert.deepEqual(requestsDestination(page('','http://localhost:5193/zp/'),''),{kind:'wix'},'local dev may post')
  assert.deepEqual(requestsDestination(page(),'https://zp-city.example.workers.dev'),relay('https://zp-city.example.workers.dev/api/change-requests'))
  assert.deepEqual(requestsDestination(page('?requests=http://127.0.0.1:8787'),'https://a.example'),relay('http://127.0.0.1:8787/api/change-requests'))
  assert.deepEqual(requestsDestination(page('?qa&requests=https://requests.example'),''),relay('https://requests.example/api/change-requests'),
    'browser QA names its mock relay')
  assert.deepEqual(requestsDestination(page('?requests=javascript:alert(1)'),''),{kind:'wix'})
  assert.deepEqual(requestsDestination(page('?requests=wss://a.example'),'not a url'),{kind:'wix'})
  for(const q of ['?requests=off','?qa','?qa&reference','?reference'])
    assert.equal(requestsDestination(page(q),'https://a.example'),undefined,q)
  assert.equal(requestsDestination(page('','file:///tmp/zp/index.html'),''),undefined,'standalone file')
})

test('drafts survive reloads and broken storage',()=>{
  const store=memory()
  assert.deepEqual(loadDraft(store),{text:''})
  saveDraft(store,{text:'Тут бракує',method:'voice'})
  assert.deepEqual(loadDraft(store),{text:'Тут бракує',method:'voice'})
  saveDraft(store,{text:''})
  assert.equal(store.data.size,0)
  store.setItem('zp-change-draft','{bad')
  assert.deepEqual(loadDraft(store),{text:''})
  const broken={getItem(){throw Error('denied')},setItem(){throw Error('denied')},removeItem(){throw Error('denied')}}
  assert.deepEqual(loadDraft(broken),{text:''})
  assert.equal(saveDraft(broken,{text:'x'}),false)
})

const body=payload('Додайте зупинку','text',spot({x:1,z:2,yaw:0,drive:false}),'uk-UA')
test('submission posts JSON and reports success',async()=>{
  const store=memory(),{calls,send}=server(201)
  assert.deepEqual(await submit(relaySink('https://r.example/api/change-requests'),body,store,send),{state:'sent',id:1})
  assert.equal(calls[0].url,'https://r.example/api/change-requests')
  assert.deepEqual(calls[0].body,body)
  assert.deepEqual(outbox(store),[])
})

test('without a server or network the request waits on this device',async()=>{
  const store=memory()
  assert.deepEqual(await submit(undefined,body,store,server(201).send),{state:'queued'})
  assert.deepEqual(await submit(relaySink('https://r.example'),body,store,server(0).send),{state:'queued'})
  assert.deepEqual(await submit(relaySink('https://r.example'),body,store,server(503).send),{state:'queued'})
  assert.equal(outbox(store).length,3)
  const full=memory()
  for(let i=0;i<60;i++)await submit(undefined,{...body,text:String(i)},full,server(201).send)
  assert.equal(outbox(full).length,50)
  assert.equal(outbox(full)[0].text,'10','oldest requests make room')
})

test('rejections keep the text in the form with a reason',async()=>{
  const store=memory()
  assert.deepEqual(await submit(relaySink('https://r.example'),body,store,server(429).send),{state:'failed',message:'Забагато запитів. Спробуйте за кілька хвилин'})
  assert.deepEqual(await submit(relaySink('https://r.example'),body,store,server(400).send),{state:'failed',message:'Порожній запит'})
  assert.deepEqual(await submit(relaySink('https://r.example'),body,store,server(403).send),{state:'failed',message:'Сервер не прийняв запит (403)'})
  assert.deepEqual(outbox(store),[])
  const broken={getItem:()=>null,setItem(){throw Error('quota')},removeItem(){}}
  assert.equal((await submit(undefined,body,broken,server(201).send)).state,'failed')
})

test('the outbox flushes in order and keeps what can still succeed',async()=>{
  const store=memory()
  for(const text of ['a','b','c','d'])await submit(undefined,{...body,text},store,server(201).send)
  assert.equal(await flush(undefined,store,server(201).send),0,'no server: nothing leaves')
  assert.equal(outbox(store).length,4)
  // a sent, b permanently rejected, c hits the rate limit: c and d wait.
  const first=server(201,400,429)
  assert.equal(await flush(relaySink('https://r.example'),store,first.send),1)
  assert.deepEqual(first.calls.map(c=>c.body.text),['a','b','c'])
  assert.deepEqual(outbox(store).map(p=>p.text),['c','d'])
  const second=server(201)
  assert.equal(await flush(relaySink('https://r.example'),store,second.send),2)
  assert.deepEqual(outbox(store),[])
  assert.equal(store.data.has('zp-change-outbox'),false)
})

const clip={dataUrl:'data:audio/webm;base64,'+Buffer.from(Uint8Array.from({length:3000},(_,i)=>i%256)).toString('base64'),
  mime:'audio/webm',durationSec:3.4,sizeBytes:3000}
const standing=spot({x:1,z:2,yaw:0,drive:false})

test('a request is text, a voice note or both',()=>{
  assert.deepEqual(compose('  ','text',false),{error:'Опишіть або запишіть голосом, що додати чи виправити'})
  assert.deepEqual(compose('','text',true),{text:'',method:'voice'},'audio alone is enough')
  assert.deepEqual(compose(' Лавка ','text',false),{text:'Лавка',method:'text'})
  assert.deepEqual(compose('Лавка',undefined,false),{text:'Лавка',method:'text'})
  assert.deepEqual(compose('Лавка','text',true),{text:'Лавка',method:'mixed'})
  assert.deepEqual(compose('Лавка','voice',true),{text:'Лавка',method:'voice'})
  assert.deepEqual(compose('я'.repeat(2001),'text',true),{error:'Не більше 2000 символів'})
})

test('the voice note rides in the payload only when recorded, for both destinations',async()=>{
  const plain=payload('Лавка','text',standing,'uk-UA')
  assert.equal('audio' in plain,false)
  const both=payload('Лавка','mixed',standing,'uk-UA',{audio:clip})
  assert.deepEqual(both.audio,clip)
  const only=payload('','voice',standing,'uk-UA',{audio:clip})
  assert.equal(only.text,'')
  const relay=server(201)
  assert.deepEqual(await submit(relaySink('https://relay.example/api/change-requests'),only,memory(),relay.send),{state:'sent',id:1})
  assert.deepEqual(relay.calls[0].body.audio,clip,'relay gets the same audio object')
})

// localStorage that holds at most `limit` characters in total, like a browser quota.
function quota(limit:number){
  const m=memory()
  return {...m,setItem(k:string,v:string){
    let used=v.length
    for(const [key,value] of m.data)if(key!==k)used+=value.length
    if(used>limit)throw new DOMException('The quota has been exceeded.','QuotaExceededError')
    m.setItem(k,v)
  }}
}

test('a voice note too large for localStorage stays in the form instead of crashing',async()=>{
  const store=quota(3000),offline=server(0)
  assert.deepEqual(await submit(relaySink('https://relay.example/api/change-requests'),payload('Лавка','mixed',standing,'uk-UA',{audio:clip}),store,offline.send),
    {state:'failed',message:'Немає зв’язку, а запис завеликий для збереження на пристрої. Спробуйте надіслати пізніше'})
  assert.deepEqual(outbox(store),[],'the outbox is untouched')
  assert.deepEqual(await submit(undefined,payload('Лавка','text',standing,'uk-UA'),store,offline.send),{state:'queued'},'text still queues')
  const small={...clip,dataUrl:'data:audio/webm;base64,AAAA',sizeBytes:3}
  assert.deepEqual(await submit(undefined,payload('','voice',standing,'uk-UA',{audio:small}),store,offline.send),{state:'queued'})
  assert.deepEqual(outbox(store).map(p=>p.audio?.sizeBytes),[undefined,3],'a small clip waits in the outbox with its audio')
  assert.equal(saveDraft(quota(5),{text:'довгий текст'}),false,'a draft that does not fit is skipped quietly')
})
