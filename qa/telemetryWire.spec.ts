import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {runInNewContext} from 'node:vm'
import {districtCodes,commonBlobs,commonDoubles,dataset,decode,events,maxEvents,path,slot,slots,type DistrictCode,type EventName} from '../src/telemetryWire.ts'
import relay from '../relay/public.js'
import {districtsSummary,aiSummary,perfCheckSummary,playerPulls,queries,query} from './telemetrySql.mjs'

const run='0b9d4f2e-1111-4222-8333-444455556666',distinct_id='1b9d4f2e-1111-4222-8333-444455556666'
const common={run,distinct_id,build:'index-abc_1',device:'phone',os:'ios',webview:'no',dpr:3,probe:'no',automation:'no'}
const body=(event:string,data:Record<string,unknown>={},extra={})=>({common:{...common,...extra},events:[{event,run_ms:1200,data}]})
const names=Object.keys(events) as EventName[]
function read(event:EventName,point:{blobs:string[],doubles:number[]}){
  return Object.fromEntries(slots(event).map(({field,column})=>{
    const [,kind,n]=column.match(/^(blob|double)(\d+)$/)!
    return [field,(kind==='blob'?point.blobs:point.doubles)[+n-1]]
  }))
}

test('every event fits twenty text and twenty number columns without a repeated field',()=>{
  for(const event of names){
    const list=slots(event)
    assert.equal(new Set(list.map(s=>s.field)).size,list.length,event)
    assert.ok(list.filter(s=>s.column.startsWith('blob')).length<=20,event)
    assert.ok(list.filter(s=>s.column.startsWith('double')).length<=20,event)
  }
  assert.deepEqual(commonBlobs.map(f=>slot('zp_fault',f)),['blob1','blob2','blob3','blob4','blob5','blob6','blob7'])
  assert.deepEqual(commonDoubles.map(f=>slot('zp_play',f)),['double1','double2','double3'])
  assert.throws(()=>slot('zp_play','sceonds'),/zp_play has no field sceonds/)
})

test('a point keeps known fields in their columns and marks the kind of traffic',()=>{
  const [point]=decode(body('zp_fault',{issue:'webgl',detail:'TypeError 12:34',resource:'IMG',near:4,extra:'dropped'}))!
  assert.deepEqual(point.indexes,['zp_fault'])
  const fault=read('zp_fault',point)
  assert.deepEqual([fault.issue,fault.detail,fault.resource,fault.near,fault.run_ms,fault.dpr,fault.weight],['webgl','TypeError 12:34','IMG',4,1200,3,1])
  assert.ok(!JSON.stringify(point).includes('dropped'))
  const traffic=(extra:object)=>read('zp_open',decode(body('zp_open',{},extra))![0]).traffic
  assert.deepEqual([traffic({}),traffic({probe:'yes'}),traffic({probe:'yes',automation:'yes'})],['player','probe','automation'])
  const started=(app:unknown)=>read('zp_started',decode(body('zp_started',{},{app}))![0]).app
  assert.deepEqual([started('android'),started('none'),started('com.example')],['android','none','other'])
  const play=(data:Record<string,unknown>)=>read('zp_play',decode(body('zp_play',data))![0])
  assert.deepEqual([slot('zp_play','preset'),slot('zp_play','render_ms'),slot('zp_play','draws'),slot('zp_play','tris_k'),slot('zp_play','stutter_n')],
    ['blob20','double17','double18','double19','double20'])
  const diag=play({preset:'low',render_ms:14.2,draws:245,tris_k:612,stutter_n:3})
  assert.deepEqual([diag.preset,diag.render_ms,diag.draws,diag.tris_k,diag.stutter_n],['low',14.2,245,612,3])
  assert.equal(play({preset:'ultra'}).preset,'other')
  const perfPoint=read('zp_perf',decode(body('zp_perf',{preset:'low',view:'reduced',gpu:'mali',tier:'light',seconds:120,fps:38,fps_p10:22,dt_p95_ms:32.4,gpu_ms:14.1,shadow_ms:1.2,probe_ms:.3,draws:240,tris_k:510,programs:140,geoms:310,textures:170,heap_mb:155,stutter_250:2,stutter_500:1,weight:4}))![0])
  assert.deepEqual([perfPoint.tier,perfPoint.dt_p95_ms,perfPoint.gpu_ms,perfPoint.shadow_ms,perfPoint.stutter_500,perfPoint.weight],['light',32.4,14.1,1.2,1,4])
  assert.equal(read('zp_perf',decode(body('zp_perf',{tier:'bogus'}))![0]).tier,'other')
  const diff=perfCheckSummary([
    {build:'new1',os:'android',gpu:'mali',last_seen:'2027-01-02 01:00:00',play_s:600,fps_w:600*18,slow_s:360,draws_s:600,draws_w:600*420,perf_s:600,p95_w:600*70,webgl:0},
    {build:'old1',os:'android',gpu:'mali',last_seen:'2027-01-02 00:00:00',play_s:600,fps_w:600*28,slow_s:180,draws_s:600,draws_w:600*320,perf_s:600,p95_w:600*45,webgl:0},
    {build:'new1',os:'win',gpu:'intel',last_seen:'2027-01-02 01:00:00',play_s:600,fps_w:600*36,slow_s:90,draws_s:600,draws_w:600*300,perf_s:600,p95_w:600*28,webgl:0},
    {build:'old1',os:'win',gpu:'intel',last_seen:'2027-01-02 00:00:00',play_s:600,fps_w:600*24,slow_s:240,draws_s:0,draws_w:0,perf_s:600,p95_w:600*42,webgl:0},
  ])
  assert.match(diff[0].status,/^REGRESSION:.*fps_drop.*slow_up.*p95_up.*draws_up/)
  assert.equal(diff[1].status,'IMPROVED')
  // A batch cannot pass an event off as somebody else's.
  assert.equal(read('zp_open',decode(body('zp_open',{distinct_id:'x',run:'y'}))![0]).run,run)
})

test('values the game never sends are not stored',()=>{
  const fault=(data:object)=>read('zp_fault',decode(body('zp_fault',data as Record<string,unknown>))![0])
  for(const detail of ['https://example.com/?key=1','привіт','<b>','x'.repeat(81),{},5])assert.equal(fault({detail}).detail,'other')
  assert.equal(fault({}).detail,'')
  for(const near of [NaN,Infinity,'5',null,1e13])assert.equal(fault({near}).near,0)
  const lag=(weight:unknown)=>read('zp_lag',decode(body('zp_lag',{weight}))![0]).weight
  assert.deepEqual([lag(10),lag(0),lag(-4),lag(1e6),lag('10')],[10,1,1,1,1])
  const opened=read('zp_open',decode(body('zp_open',{utm_source:'лист\u0000'+'x'.repeat(200)},{os:'Windows NT 10.0'}))![0])
  assert.equal(opened.utm_source,'лист '+'x'.repeat(95))
  assert.equal(opened.os,'other')
})

test('a malformed batch is refused, and an unknown event is skipped beside a known one',()=>{
  for(const bad of [null,[],'x',{},{common},{common,events:{}},{common,events:[]},body('zp_unknown'),body('constructor'),
    body('zp_open',{},{run:'short'}),body('zp_open',{},{distinct_id:undefined}),
    {common,events:Array(maxEvents+1).fill({event:'zp_open'})}])assert.equal(decode(bad),undefined,JSON.stringify(bad)?.slice(0,80))
  assert.equal(decode({common,events:[{event:'zp_unknown'},null,{event:'zp_idle'}]})!.length,1)
})

test('the largest batch stays within the dataset text limit per point',()=>{
  const long='a '.repeat(2250),point=decode(body('zp_use',{used:long,shown:long}))![0]
  assert.ok(point.blobs.reduce((n,b)=>n+Buffer.byteLength(b),0)<=16384)
  assert.equal(read('zp_use',point).used,long)
})

test('the relay endpoint answers each kind of request and writes only valid batches',async()=>{
  const written:any[]=[],keys:string[]=[]
  let success=true
  const env:any={ORIGINS:'https://www.vltansky.com,https://vltansky.com',ZP_EVENTS:{writeDataPoint:(p:unknown)=>written.push(p)},
    ZP_EVENTS_RATE:{limit:async({key}:{key:string})=>{keys.push(key);return {success}}}}
  const call=(init:RequestInit={},origin:string|undefined='https://www.vltansky.com',use=env)=>relay.fetch(new Request('https://relay.example'+path,
    {method:'POST',...init,headers:{...origin&&{Origin:origin},'CF-Connecting-IP':'203.0.113.7'}}),use)
  const good=JSON.stringify(body('zp_ready',{load_ms:900}))
  const ok=await call({body:good})
  assert.deepEqual([ok.status,ok.headers.get('access-control-allow-origin')],[204,'https://www.vltansky.com'])
  assert.equal(written.length,1)
  assert.deepEqual(keys,['203.0.113.7'])
  assert.ok(!JSON.stringify(written).includes('203.0.113.7'),'the address is never stored')
  assert.equal((await call({body:good},'https://evil.example')).status,403)
  assert.equal((await call({body:good},'')).status,403)
  assert.equal((await call({method:'OPTIONS'})).status,204)
  assert.equal((await call({method:'GET'})).status,405)
  assert.equal((await call({body:'{'})).status,400)
  assert.equal((await call({body:JSON.stringify(body('zp_unknown'))})).status,400)
  assert.equal((await call({body:'я'.repeat(20000)})).status,413)
  assert.equal((await call({body:good},undefined,{...env,ZP_EVENTS:undefined})).status,503)
  success=false
  assert.equal((await call({body:good})).status,429)
  assert.equal(written.length,1)
  // The rest of the relay stays closed.
  assert.equal((await relay.fetch(new Request('https://relay.example/other'),env)).status,404)
})

// The page's sender alone, with Cloudflare on whichever sink ships today.
const sender=(stripTypeScriptTypes(readFileSync('src/telemetryDelivery.ts','utf8')).replace(/^import .*$/gm,'').replaceAll('export ',''))
  .replace(/cloudflare:(true|false)/,'cloudflare:true').replace(/posthog:(true|false)/,'posthog:false')
function browser(){
  const store=new Map<string,string>()
  const clock={now:1e12}
  return {store,clock,load(persist=true){
    const requests:{url:string,body:any}[]=[],time={ms:500}
    const deliver=runInNewContext(sender+'\ndelivery',{Date:{now:()=>clock.now},performance:{now:()=>time.ms},
      localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v)}},
      fetch:async(url:string,{body}:{body:string})=>{requests.push({url,body:JSON.parse(body)})}})(common,persist,()=>true)
    return {deliver,time,requests,sent:()=>requests.flatMap(r=>r.body.events.map((e:any)=>e.event)),opens:()=>requests.flatMap(r=>r.body.events).filter((e:any)=>e.event==='zp_open')}
  }}
}

test('the page posts to the path the relay serves, in a form it accepts, without the referring address',()=>{
  const {deliver,requests}=browser().load()
  deliver.send('zp_open',{nav:'reload',referrer:'https://news.example/story',referring_domain:'news.example'})
  assert.equal(new URL(requests[0].url).pathname,path)
  assert.ok(!JSON.stringify(requests).includes('/story'))
  const open=read('zp_open',decode(requests[0].body)![0])
  assert.deepEqual([open.nav,open.referring_domain,open.build,open.run_ms],['reload','news.example',common.build,500])
})

test('a hiding page sends its last events in one request',()=>{
  const {deliver,requests}=browser().load()
  deliver.together(()=>{deliver.send('zp_play',{seconds:4});deliver.send('zp_use',{used:'map'});deliver.send('zp_leave')})
  assert.deepEqual(requests.map(r=>r.body.events.length),[3])
  deliver.together(()=>{})
  assert.equal(requests.length,1)
})

test('a reload loop sends one open a minute and the next one carries the count',()=>{
  const b=browser()
  const visit=()=>{const page=b.load();page.deliver.send('zp_open');page.deliver.send('zp_stage',{stage:'net'});page.deliver.send('zp_fault',{issue:'webgl'});return page}
  assert.deepEqual(visit().sent(),['zp_open','zp_stage','zp_fault'])
  for(let i=0;i<30;i++){b.clock.now+=1000;assert.deepEqual(visit().sent(),['zp_fault'],'faults are never held')}
  b.clock.now+=60000
  const next=visit()
  assert.equal(next.opens()[0].data.repeats,30)
  // Opens in total: every load is either sent or counted once.
  b.clock.now+=60000
  assert.equal(visit().opens()[0].data.repeats,undefined)
})

test('a quick reload that becomes a real visit reports its whole funnel once',()=>{
  const b=browser()
  b.load().deliver.send('zp_open')
  b.clock.now+=5000
  const again=b.load()
  again.deliver.send('zp_open');again.deliver.send('zp_stage',{stage:'net'})
  assert.deepEqual(again.sent(),[])
  again.deliver.send('zp_ready')
  assert.deepEqual(again.sent(),['zp_open','zp_stage','zp_ready'])
  b.clock.now+=60000
  const later=b.load()
  later.deliver.send('zp_open')
  assert.equal(later.opens()[0].data.repeats,undefined)
  // So does one that only loads slowly.
  b.clock.now+=1000
  const slow=b.load()
  slow.deliver.send('zp_open')
  slow.time.ms=10000
  slow.deliver.send('zp_stage',{stage:'net'})
  assert.deepEqual(slow.sent(),['zp_open','zp_stage'])
})

test('without storage, and for checks, every open is sent',()=>{
  const b=browser()
  for(let i=0;i<2;i++){const page=b.load(false);page.deliver.send('zp_open');assert.equal(page.opens().length,1)}
  assert.equal(b.store.size,0)
})

// Literal field names at the call sites must all have a column, or they vanish silently.
test('the fields the client writes by name have columns',()=>{
  const files=['telemetry','telemetrySummaries'].map(name=>readFileSync(`src/${name}.ts`,'utf8')).join('\n')
  const left=new Set<string>()
  for(const [,event,data] of files.matchAll(/send\('(zp_\w+)',\{([^}\n]*)/g)){
    assert.ok(Object.hasOwn(events,event),event)
    const fields=new Set(slots(event as EventName).map(s=>s.field))
    for(const [,field] of data.matchAll(/(?:^|,)(\w+)(?=[:,]|$)/g))if(!fields.has(field))left.add(event+'.'+field)
  }
  assert.deepEqual([...left],[])
  for(const field of ['place','peers_10s','programs_10s','peer_age_s'])assert.ok(slot('zp_fault',field))
})

test('only district codes with fixed-width seconds reach the dataset, in zp_use',()=>{
  const common={run:'a'.repeat(36),distinct_id:'b'.repeat(36)}
  const column=slot('zp_use','districts'),at=Number(column.slice(4))-1
  assert.equal(column,'blob10')
  const stored=(districts:string)=>decode({common,events:[{event:'zp_use',data:{districts}}]})![0].blobs[at]
  const all=' '+districtCodes.map(code=>code+':0300:0000:0012').join(' ')+' '
  for(const good of [' voz:0120:0030:0000 ',all])assert.equal(stored(good),good)
  for(const bad of [' voz:120:30:0 ','voz:0120:0030:0000',' abc:0120:0030:0000 ',' voz:0120:0030:0000 2224:1222 '])assert.equal(stored(bad),'other')
})

test('district time adds up over devices and sorts by minutes',()=>{
  type Metric=`${DistrictCode}_${'visitors'|'walk'|'drive'|'ride'}`
  const row=(device:string,own:Partial<Record<Metric,number>>)=>({device,...Object.fromEntries(districtCodes.flatMap(c=>['visitors','walk','drive','ride'].map(f=>[c+'_'+f,0]))),...own})
  const found=districtsSummary([row('desktop',{voz_visitors:2,voz_walk:60,voz_drive:60}),row('phone',{voz_visitors:1,voz_walk:120,dni_visitors:3,dni_ride:720})])
  assert.deepEqual(found.filter(r=>r.device==='all').map(r=>[r.district,r.minutes,r.time_pct,r.visitors,r.minutes_each,r.walk_pct,r.drive_pct,r.ride_pct]),
    [['Dniprovskyi',12,75,3,4,0,0,100],['Voznesenivskyi',4,25,3,1.3,75,25,0]])
  assert.deepEqual(found.filter(r=>r.device==='desktop').map(r=>r.district),['Voznesenivskyi'])
  // Analytics Engine refuses longer text.
  assert.ok(queries.districts.sql(9999).length<10000)
})

test('ready queries weigh samples and read existing columns of player traffic',()=>{
  for(const [name,{sql}] of Object.entries(queries)){
    const text=sql(24)
    // Written by the Worker that takes players' changes, which has no automated visits.
    if(text.includes('FROM zp_player_changes')){assert.match(text,/_sample_interval/,name);continue}
    assert.match(text,new RegExp('FROM '+dataset),name)
    assert.match(text,/_sample_interval/,name)
    // Volume counts everything that is billed, checks included. The relay
    // writes `zp_hosts` itself, about a city and not about one visitor.
    if(name!=='volume'&&name!=='hosts')assert.match(text,/blob7='player'/,name)
    assert.doesNotMatch(text,/undefined|NaN|;/,name)
    assert.doesNotMatch(text,/\b(JOIN|UNION)\b/,name)
    // Both branches of if() must have one type: Double columns pair with 0.0, Integer weights with 0.
    assert.doesNotMatch(text,/,double\d+,0\)/,name)
    assert.doesNotMatch(text,/,(w|_sample_interval),0\.0\)/,name)
  }
  assert.match(queries.funnel.sql(24),new RegExp(slot('zp_open','shown')+"='visible'"))
  assert.match(queries.opens.sql(24),new RegExp('1\\+'+slot('zp_open','repeats')))
})

test('the query runner posts the SQL with the token in a header and shows what the service refused',async()=>{
  const seen:any[]=[]
  const access={account:'acc',token:'secret',request:async(url:string,init:any)=>{seen.push([url,init]);return Response.json({data:[{event:'zp_open',points:3}]})}}
  assert.deepEqual(await query('SELECT 1',access as any),[{event:'zp_open',points:3}])
  const [[url,init]]=seen
  assert.equal(url,'https://api.cloudflare.com/client/v4/accounts/acc/analytics_engine/sql')
  assert.deepEqual([init.method,init.headers.Authorization,init.body],['POST','Bearer secret','SELECT 1\nFORMAT JSON'])
  await assert.rejects(query('SELECT 1',{account:'acc',token:'secret',request:async()=>new Response('no such column',{status:422})} as any),(error:Error)=>/422: no such column/.test(error.message)&&!error.message.includes('secret'))
  await assert.rejects(query('SELECT 1',{account:'',token:''} as any),/Account Analytics > Read/)
})

test('the ChatGPT funnel counts players once and leaves our own trial out',async t=>{
  // Keep the 24-hour reporting window aligned with the dated fixture,
  // independent of the clock on each CI runner.
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2027,0,2,12)})
  const row=(who:string,device:string,used:string)=>({who,device,used:` ${used} `,sampling:1})
  const rows=[row('a','phone','request:sent ai:offer'),row('a','phone','request:sent ai:offer ai:note ai:chatgpt'),row('b','desktop','request:queued ai:offer ai:note'),
    row('c','desktop','request:sent'),row('d','desktop','ai:menu ai:copy')]
  const pull=(number:number,merged_at:string|null,created_at=new Date().toISOString())=>({number,created_at,pull_request:{merged_at}})
  const pulls=await playerPulls(24,(async()=>Response.json([pull(935,null),pull(1062,null),pull(1148,null),pull(940,null),pull(941,'2027-01-02'),pull(900,null,'2026-12-01'),{number:942,created_at:new Date().toISOString()}])) as any)
  assert.deepEqual(pulls.map(p=>p.number),[940,941])
  const [desktop,phone,all]=aiSummary(rows,pulls) as any[]
  assert.deepEqual([phone.sent_note,phone.to_chatgpt,desktop.sent_note,desktop.opened,desktop.to_chatgpt,desktop.from_menu],[1,1,2,1,0,1])
  assert.deepEqual([all.sent_note,all.offered,all.opened,all.to_chatgpt,all.pull_requests,all.landed],[3,2,2,1,2,1])
  assert.deepEqual([all.opened_pct,all.chatgpt_pct],[100,50])
})
