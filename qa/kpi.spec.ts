import {test} from 'node:test'
import assert from 'node:assert/strict'
import worker from '../relay/kpi.js'
import {kpiQueries,kpiSummary} from '../relay/kpiQueries.js'
import {badgeClaim} from '../src/roleBadge.ts'

const noon=Date.UTC(2027,0,10,10),today=Math.floor((noon/1000+7200)/86400)
const empty={start:[{at:String(noon/1000-9*86400)}],steps:[],series:[],sources:[],fps:[],fpsSeries:[],sourceSeries:[],signupSeries:[],faultSeries:[],signups:[],faults:[],cohorts:[],aiPlayers:[],aiPlayerSeries:[],aiChanges:[]}

test('shares stand on people and add up over devices',()=>{
  const step=(current:number,event:string,device:string,visitors:number,seconds=0)=>({current,event,device,visitors:String(visitors),seconds})
  const s=kpiSummary(24,noon,{...empty,steps:[step(1,'zp_open','phone',80),step(1,'zp_open','desktop',20),step(1,'zp_ready','phone',40),
    step(1,'zp_ready','desktop',20),step(1,'zp_play','desktop',20,36000),step(0,'zp_open','phone',10),step(0,'zp_ready','phone',5)]})
  assert.deepEqual([s.now.opened,s.now.reached,s.now.reachedShare,s.now.minutesEach,s.now.hours],[100,60,.6,10,10])
  assert.deepEqual([s.before!.reached,s.before!.minutesEach],[5,0])
  assert.deepEqual(s.devices.map(d=>d.reachedShare),[.5,1])
  assert.equal(s.series.length,24)
})

test('a period without a full earlier one is not compared',()=>{
  assert.equal(kpiSummary(168,noon,empty).before,null)
  assert.equal(kpiSummary(720,noon,empty).series.length,10)
})

test('a return counts only after the later day is over',()=>{
  const row=(first:number,players:number,seen:Record<number,number>)=>({first:String(first),players:String(players),
    ...Object.fromEntries(Object.entries(seen).map(([d,n])=>['d'+d,String(n)]))})
  const s=kpiSummary(24,noon,{...empty,cohorts:[row(today-2,100,{[today-2]:100,[today-1]:30,[today]:5}),row(today-1,50,{[today-1]:50,[today]:20}),row(today,7,{[today]:7})]})
  const by=(d:number)=>s.days.find(x=>x.day===d)!
  assert.deepEqual([by(today-2).nextDay,by(today-1).nextDay,by(today).nextDay],[.3,null,null])
  assert.deepEqual([by(today).players,by(today).fresh],[32,7])
  assert.equal(s.nextDay,.3)
})

test('one source keeps one name and the tail is folded',()=>{
  const sources=[['l.threads.com','',5],['direct','ig_text_post_permalink',2],['www.google.com','',4],['direct','',9],
    ...Array.from({length:8},(_,i)=>['s'+i+'.ua','',1])].map(([domain,utm,visitors])=>({domain,utm,visitors}))
  const s=kpiSummary(24,noon,{...empty,sources}).sources
  assert.deepEqual(s.slice(0,3),[{name:'direct',players:9},{name:'threads.com',players:7},{name:'google.com',players:4}])
  assert.deepEqual([s.length,s.at(-1)],[9,{name:'other',players:3}])
})

test('frame rate is weighed by playing time, and thin points are left out',()=>{
  const row=(current:number,device:string,os:string,seconds:number,fps:number,slow=0)=>({current,device,os,seconds,frames:seconds*fps,slow,visitors:'20'})
  const hour=Math.floor(noon/3600000),point=(bucket:number,os:string,visitors:number)=>({bucket:String(bucket),device:os==='ios'?'phone':'desktop',os,slow:5,frames:600,seconds:20,visitors:String(visitors)})
  const {groups,series}=kpiSummary(24,noon,{...empty,fps:[row(1,'phone','ios',300,60,30),row(1,'phone','android',100,20),row(0,'phone','ios',100,50)],
    fpsSeries:[point(hour,'ios',10),point(hour,'mac',9)]}).frameRate
  assert.deepEqual(groups.map(g=>[g.device,g.os,g.fps,g.before]),[['phone','',50,50],['phone','ios',60,50],['phone','android',20,null]])
  assert.equal(groups[1].slow,.1)
  assert.deepEqual(series.at(-1),{at:hour,ios:30,android:null,win:null,mac:null})
  assert.equal(series.length,24)
})

test('the ChatGPT way counts players, then changes',()=>{
  const hour=Math.floor(noon/3600000),row=(change:string,step:string)=>({change,step,bucket:String(hour)})
  const s=kpiSummary(24,noon,{...empty,aiPlayers:[{looked:'9',went:'5'}],aiPlayerSeries:[{bucket:hour-1,looked:'6',went:'5'}],
    aiChanges:[row('a','started'),row('b','started'),row('a','opened'),row('a','live')]})
  assert.deepEqual(s.ai,{looked:9,went:5,started:2,opened:1,live:1})
  const over=s.over as Record<string,(number|null)[]>
  assert.deepEqual([over['ai.looked'].at(-2),over['ai.started'].at(-1),over['ai.opened'].at(-1)],[6,2,1])
})

test('every number of the page has a history of the same length',()=>{
  const hour=Math.floor(noon/3600000),step=(event:string,device:string,visitors:number,seconds=0,bucket=hour-1)=>({bucket:String(bucket),event,device,visitors:String(visitors),seconds})
  const s=kpiSummary(24,noon,{...empty,series:[step('zp_open','phone',40),step('zp_open','desktop',9),step('zp_ready','phone',20),step('zp_ready','desktop',9),
    step('zp_play','phone',10,7200),step('zp_open','phone',99,0,hour-200)],
    sources:[['www.google.com',5],...Array.from({length:8},(_,i)=>['s'+i+'.ua',9])].map(([domain,visitors])=>({domain,utm:'',visitors})),
    sourceSeries:[{bucket:hour,domain:'www.google.com',utm:'',visitors:'3'},{bucket:hour,domain:'s1.ua',utm:'',visitors:'2'}],
    signupSeries:[{bucket:hour,visitors:'4'}],faults:[{issue:'webgl',visitors:2}],faultSeries:[{bucket:hour,issue:'webgl',visitors:'2'}]})
  const at=(key:string,i:number)=>(s.over as Record<string,(number|null)[]>)[key].at(i)
  for(const [key,values] of Object.entries(s.over))assert.equal((values as unknown[]).length,24,key)
  assert.deepEqual([at('opened',-2),at('players',-2),at('phone.reachedShare',-2),at('desktop.reachedShare',-2)],[49,29,.5,null])
  assert.deepEqual([at('minutesEach',-2),at('online',-2),at('online',-1)],[12,2,null])
  assert.deepEqual([at('source.other',-1),at('source.s1.ua',-1),at('signups',-1),at('fault.webgl',-1)],[3,2,4,2])
  for(const {name} of s.sources)assert.ok('source.'+name in s.over,name)
})

test('reload loops and hidden pages do not count as people',()=>{
  const {steps,cohorts}=kpiQueries(24,today)
  assert.match(steps,/count\(DISTINCT blob2\)/)
  assert.match(steps,/index1!='zp_open' OR blob9='visible'/)
  for(const sql of [steps,cohorts])assert.match(sql,/blob7='player'/)
})

test('only admins get the numbers, and no identifier leaves with them',async t=>{
  const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
  const jwk=await crypto.subtle.exportKey('jwk',keys.publicKey)
  let asked=0
  t.mock.method(globalThis,'fetch',async(url:string,init?:RequestInit)=>{
    if(url==='https://key.example')return Response.json(jwk)
    asked++
    assert.equal(new Headers(init!.headers).get('authorization'),'Bearer token')
    return Response.json({data:[]})
  })
  const pass=async(role:string,until=Date.now()+60000)=>role+'.'+until+'.'+Buffer.from(await crypto.subtle.sign(
    {name:'ECDSA',hash:'SHA-256'},keys.privateKey,new TextEncoder().encode(badgeClaim(role,until)))).toString('base64url')
  const env={ORIGINS:'https://www.vltansky.com',BADGE_KEY:'https://key.example',ACCOUNT_ID:'a',ANALYTICS_TOKEN:'token'}
  const ask=(query:string,badge?:string,origin='https://www.vltansky.com',over={})=>worker.fetch(new Request('https://kpi.example/'+query,
    {headers:{Origin:origin,...badge&&{Authorization:'Bearer '+badge}}}),{...env,...over} as never)
  const admin=await pass('admin')
  for(const badge of [undefined,'secret',await pass('vip'),await pass('admin',Date.now()-1)])assert.equal((await ask('',badge)).status,401)
  assert.equal((await ask('',admin,'https://evil.example')).status,403)
  assert.equal((await ask('?hours=5',admin)).status,400)
  assert.equal((await ask('',admin,undefined,{ANALYTICS_TOKEN:''})).status,503)
  assert.equal(asked,0)
  const reply=await ask('?hours=24',admin)
  assert.equal(reply.status,200)
  assert.equal((await reply.json()).ok,true)
  const once=asked
  await ask('?hours=24',admin)
  assert.equal(asked,once)
})
