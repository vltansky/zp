import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {blankError,movementMeter,loadingMeter,missionMeter} from '../src/telemetry.ts'
import {lagMeter,meter,usageMeter} from '../src/telemetrySummaries.ts'

// The page script as one piece, so a check can run it in a made-up browser.
const rawSource=['statisticsConsent','appShell','telemetrySummaries','telemetryDelivery','telemetry']
  .map(name=>stripTypeScriptTypes(readFileSync(`src/${name}.ts`,'utf8')).replace(/^import .*$/gm,'').replaceAll('export ','')).join('\n')
// Existing transport fixtures model a consenting player, including storage failures after startup.
const source=rawSource+'\nfunction statisticsGrant(){return "fixture"}\n'
// One text per event, whichever sink ships: the relay takes batches, PostHog single events.
const each=(body:string):string[]=>{
  const {common,events}=JSON.parse(body)
  return events?events.map(({event,run_ms,data}:any)=>JSON.stringify({event,properties:{...common,run_ms,...data}})):[body]
}

test('active time and travel are deltas, excluding idle, paused, stalled and jump frames',()=>{
  const records:any[]=[]
  const m=meter((event,data)=>records.push({event,...data}))
  m.frame(.1,false,1,'walk')
  m.frame(.1,true,0,'walk')
  assert.equal(records.length,0)
  m.frame(.1,true,.4,'walk')
  m.frame(.1,true,3,'drive')
  m.frame(.1,true,500,'walk')
  m.frame(32,true,0,'walk')
  m.frame(.1,true,0,'walk')
  m.flush()
  m.flush()
  assert.deepEqual(records,[{event:'zp_started'},{event:'zp_play',seconds:.3,walk_m:.4,drive_m:3,ride_m:0,fps:10,slow_s:.3,worst_ms:100,city:'solo'}])
})

test('play time carries the players nearby, and solo time adds up in a separate record without them',()=>{
  const records:any[]=[]
  const m=meter((event,data)=>{if(event==='zp_play')records.push(data)})
  m.input()
  m.frame(1,true,0,'walk')
  assert.deepEqual(m.company(),{city:'solo'})
  m.crowd(2,40,2)
  m.frame(1.5,true,0,'walk')
  m.crowd(10,44,4)
  m.frame(.5,true,0,'walk')
  assert.deepEqual(m.company(),{city:'shared',near:10,near_full:4,online:44})
  m.crowd()
  m.frame(1,true,0,'walk')
  m.flush()
  assert.deepEqual(m.company(),{city:'solo'})
  assert.deepEqual(records.map(r=>[r.city,r.seconds,r.near,r.near_full,r.online]),[['solo',2,undefined,undefined,undefined],['shared',2,4,2.5,41]])
  // An empty city is still a city: zero nearby is a value, not an absence.
  m.crowd(0,0)
  m.frame(1,true,0,'walk')
  m.flush()
  assert.deepEqual([records[2].near,records[2].online],[0,0])
})

test('active seconds split by district and way of moving leave with the usage summary',()=>{
  const records:any[]=[]
  let at:'voz'|'dni'|'out'='voz',looks=0
  const m=meter(()=>{}),usage=usageMeter((event,data)=>records.push({event,...data}),m.districts)
  m.district(()=>{looks++;return at})
  m.input()
  for(let i=0;i<40;i++)m.frame(.25,true,.5,'walk')
  assert.equal(looks,10)
  m.frame(.25,false,5,'drive')
  at='dni'
  // A change of picture quality and the five-minute play record do not split the time.
  for(let i=0;i<80;i++)m.frame(.25,true,5,'drive','car',i<40?'high':'low')
  m.flush()
  at='out'
  m.frame(.25,true,.5,'ride')
  usage.flush()
  // The lookup may lag by up to a second, and a stay shorter than half a second is dropped.
  assert.equal(records.length,1)
  assert.equal(records[0].event,'zp_use')
  assert.match(records[0].districts,/^ voz:0010:000[01]:0000 dni:0000:00(19|20):0000 $/)
  // Nothing is sent twice, and without a city there is no field.
  usage.flush()
  assert.equal(records.length,1)
  const plain=usageMeter((event,data)=>records.push({event,...data}))
  plain.used('open','map');plain.flush()
  assert.deepEqual(records[1],{event:'zp_use',used:' open:map ',shown:''})
})

test('input starts a stationary session, background flushes once and a long ride checkpoints every five minutes',()=>{
  const events:string[]=[]
  const m=meter((event,data)=>events.push(event+':'+(data?.ride_m??0)))
  m.input()
  m.frame(.1,true,0,'walk')
  m.frame(.1,false,2,'ride')
  m.flush()
  for(let i=0;i<620;i++)m.frame(.5,true,2,'ride')
  assert.deepEqual(events,['zp_started:0','zp_play:0','zp_active60:0','zp_play:1200'])
  m.flush()
  m.flush()
  assert.deepEqual(events.slice(4),['zp_play:40'])
})

test('time splits by picture quality under the longest vehicle, and stutter shows beside the average',()=>{
  const records:any[]=[]
  const m=meter((event,data)=>{if(event==='zp_play')records.push(data)})
  m.input()
  for(let i=0;i<10;i++)m.frame(.0166,true,.1,'walk','foot','high')
  m.frame(.4,true,1,'drive','VAZ-2101','high')
  m.frame(.02,true,1,'drive','VAZ-2101','reduced')
  m.flush()
  assert.deepEqual(records.map(r=>[r.vehicle,r.view,r.slow_s,r.worst_ms]),
    [['VAZ-2101','high',.4,400],['VAZ-2101','reduced',0,20]])
  // The script share tells a busy processor from a busy graphics card.
  records.length=0
  for(const script of [.03,.02])m.frame(.05,true,1,'drive','VAZ-2101','reduced',{script,steps:[1,2]})
  m.flush()
  assert.deepEqual([records[0].script_ms,records[0].pixel_step,records[0].relief],[25,1,2])
  // Render split, draw/triangle averages, preset and 250 ms+ stutter counts stay separate per preset.
  records.length=0
  m.frame(.3,true,1,'drive','VAZ-2101','reduced',{script:.04,steps:[2,2],render:.018,draws:280,tris:620000,preset:'low'})
  m.frame(.02,true,1,'drive','VAZ-2101','reduced',{script:.02,steps:[2,2],render:.012,draws:320,tris:580000,preset:'low'})
  m.frame(.26,true,1,'drive','VAZ-2101','reduced',{script:.05,steps:[2,2],render:.025,draws:410,tris:810000,preset:'medium'})
  m.flush()
  assert.deepEqual(records.map(r=>[r.preset,r.render_ms,r.draws,r.tris_k,r.stutter_n]),
    [['low',15,300,600,1],['medium',25,410,810,1]])
})

test('an abandoned load reports its last milestone once, and a finished load never does',()=>{
  const events:any[]=[]
  const send=(event:string,data?:object)=>{events.push({event,...data})}
  const gone=loadingMeter(send)
  gone.at('invite',0)
  gone.at('city',40,1000,1000)
  gone.leave(9000)
  gone.leave(12000)
  const loaded=loadingMeter(send)
  loaded.ready()
  loaded.leave(9000)
  assert.deepEqual(events,[{event:'zp_leave',stage:'city',percent:40,starter:0,graphics:'normal',retry:0,files_ms:8000,hidden_ms:0,waited_ms:8000}])
})

test('a reload for another season or language is no abandoned load',()=>{
  const events:any[]=[]
  const load=loadingMeter((event,data)=>events.push({event,...data}))
  load.at('city',40,0,1000)
  load.navigating()
  load.leave(5000)
  assert.deepEqual(events,[])
  const source=readFileSync('src/season.ts','utf8')+readFileSync('src/i18n.ts','utf8')
  assert.equal(source.match(/telemetry\?\.navigating\(\)\n\s*(const url|url\.hash)/g)?.length,4,'each switch says so right before it leaves')
})

test('a load says how long each step was on screen and keeps background time apart',()=>{
  const events:any[]=[]
  const load=loadingMeter((event,data)=>events.push({event,...data}))
  load.at('invite',0,0,100)
  load.at('city',5,1000,1000)
  load.at('city',70,1000,4000)
  load.at('city',72,1000,5000)
  load.at('city',92,1000,7000)
  load.at('city',94,1000,8000)
  load.leave(10000)
  load.leave(10500) // The pagehide after a hidden page adds nothing.
  assert.deepEqual([events[0].files_ms,events[0].scene_ms,events[0].shaders_ms,events[0].hidden_ms],[4000,2000,3000,0])
  assert.ok(!('arrivals_ms' in events[0]))
  load.at('city',95,1000,20000) // Reached in the background.
  load.back(30000)
  load.at('city',98,1000,31000)
  assert.deepEqual(load.steps(31500),{files_ms:4000,scene_ms:2000,shaders_ms:3000,arrivals_ms:1000,reveal_ms:500,hidden_ms:20000})
  load.ready()
  assert.equal(events.length,1)
})

test('the time a player spends in the lobby is no step of loading',()=>{
  const load=loadingMeter(()=>{})
  load.at('city',95,0,1000)
  load.choosing(true,2000)
  load.choosing(true,3000)
  load.choosing(false,9000)
  load.choosing(false,9500)
  load.at('city',98,0,10000)
  const {choice_ms,arrivals_ms,reveal_ms}=load.steps(10500)
  assert.deepEqual([choice_ms,arrivals_ms,reveal_ms],[7000,2000,500])
})

test('a choice counts once per visit and cannot carry typed text',()=>{
  const events:any[]=[]
  const usage=usageMeter((event,data)=>events.push({event,...data}))
  usage.flush()
  assert.equal(events.length,0)
  usage.used('weather','rain');usage.used('weather','rain');usage.used('weather','snow');usage.used('club')
  usage.used('place','вулиця Незалежної України, 57');usage.used('place','a@b.com');usage.used('place','12 Main St')
  usage.shown('games')
  usage.flush()
  // A later part of the visit sends only what is new.
  usage.used('weather','rain');usage.used('horn')
  usage.flush();usage.flush()
  assert.deepEqual(events,[{event:'zp_use',used:' weather:rain weather:snow club: ',shown:' games '},{event:'zp_use',used:' horn: ',shown:''}])
  for(let i=0;i<200;i++)usage.used('place','p'+i)
  usage.flush()
  assert.equal(events.flatMap(e=>e.used.trim().split(' ')).length,80)
})

test('a job has one start and one ending with its own time',()=>{
  const events:any[]=[]
  const job=missionMeter((_event,data)=>events.push(data))
  job('yard-1','quit',500)
  job('yard-1','start',1000);job('yard-1','restart',4000)
  job('yard-1','start',4000);job('yard-1','done',64000,2);job('yard-1','quit',65000)
  assert.deepEqual(events.map(e=>[e.outcome,e.seconds,e.stars]),[['start',0,0],['restart',3,0],['start',0,0],['done',60,2]])
})

test('browser events omit private values and respect storage, privacy and offline boundaries',async()=>{
  const {runInNewContext}=await import('node:vm')
  function visit(origin:string,search='',navigator={},pathname='/zp/',leaving=false,error:object={error:new Error('private-text')}){
    const events:string[]=[]
    const window=new EventTarget()
    const document=Object.assign(new EventTarget(),{querySelector:()=>null})
    runInNewContext(source,{window,document,location:{origin,pathname,search,href:origin+pathname+search},navigator,URL,URLSearchParams,crypto,performance,
      fetch:async(_url:string,{body}:{body:string})=>{events.push(...each(body));throw Error('blocked')}})
    for(let i=0;i<2;i++)window.dispatchEvent(Object.assign(new Event('error'),error))
    if(leaving)for(let i=0;i<2;i++)window.dispatchEvent(new Event('pagehide'))
    return events
  }
  assert.equal(visit('https://mistoua.com','',{},'/').length,2)
  assert.deepEqual(visit('https://mistoua.com.evil.test','',{},'/'),[])
  const site='https://vltansky.com'
  assert.deepEqual(visit('null'),[])
  assert.deepEqual(visit('http://localhost'),[])
  assert.deepEqual(visit(site,'?qa'),[])
  assert.deepEqual(visit(site,'',{doNotTrack:'1'}),[])
  assert.deepEqual(visit(site,'',{globalPrivacyControl:true}),[])
  for(const path of ['/zp','/zp/','/zp/index.html']){
    assert.equal(visit('https://www.vltansky.com','',{},path).length,2,path)
  }
  assert.deepEqual(visit(site,'',{},'/zp/changelog/'),[])
  for(const run of [visit(site,'',{webdriver:true}),visit(site,'?telemetry=automation')]){
    assert.equal(run.length,2)
    for(const body of run){
      const {automation,probe}=JSON.parse(body).properties
      assert.equal(automation,'yes')
      assert.equal(probe,'yes')
    }
  }
  assert.equal(JSON.parse(visit(site,'?telemetry=probe')[0]).properties.automation,'no')
  const device=(navigator:object)=>JSON.parse(visit(site,'',navigator)[0]).properties.device
  assert.deepEqual([{},{userAgent:'iPhone'},{userAgent:'Macintosh',maxTouchPoints:5},{userAgent:'Macintosh',maxTouchPoints:0}].map(device),
    ['desktop','phone','phone','desktop'])
  assert.deepEqual(visit(site,'',{},'/zp/',true).map(body=>JSON.parse(body).event),['zp_open','zp_fault','zp_leave'])
  const bodies=visit(site)
  assert.equal(JSON.parse(bodies[0]).properties.automation,'no')
  assert.deepEqual(bodies.map(body=>JSON.parse(body).event),['zp_open','zp_fault'])
  assert.ok(!bodies.join('').includes('private-text'))
  const blank=visit(site,'',{},'/zp/',false,{error:null,message:'Uncaught private-text',filename:'https://private-text.example/'})
  assert.equal(JSON.parse(blank[1]).properties.detail,'blank other foreign 0:0')
  assert.ok(!blank.join('').includes('private-text'))
})

test('a script error without an error object says what kind it is and where it came from, never its text',()=>{
  const page='https://vltansky.com/zp/?fresh=1#festival/76'
  const cases:[Parameters<typeof blankError>[0],string][]=[
    [{message:'Script error.',filename:'',lineno:0,colno:0},'blank script none 0:0'],
    [{message:'ResizeObserver loop completed with undelivered notifications.',filename:'https://vltansky.com/zp/',lineno:0,colno:0},'blank resize page 0:0'],
    [{message:'Uncaught Error: Java object is gone',filename:'https://vltansky.com/zp/',lineno:1,colno:4021},'blank java page 1:4021'],
    [{message:'Uncaught TypeError: private-text is null',filename:'https://vltansky.com/zp/assets/index-a.js',lineno:7,colno:12},'blank TypeError own 7:12'],
    [{message:'Uncaught private-text',filename:'https://private-text.example/a.js',lineno:3,colno:5},'blank other foreign 3:5'],
    [{message:'PrivateError: private-text',filename:'private-text'},'blank other foreign 0:0'],
    [{},'blank none none 0:0'],
  ]
  for(const [event,expected] of cases)assert.equal(blankError(event,page),expected)
})

test('PostHog keeps sanitized first-touch attribution for the tab and only the play funnel',async()=>{
  const {runInNewContext}=await import('node:vm')
  // PostHog is off, so the way back to it is checked here.
  const withPostHog=source.replace(/cloudflare:(true|false)/,'cloudflare:false').replace(/posthog:(true|false)/,'posthog:true')
  const store=new Map<string,string>()
  const storage={getItem:(key:string)=>store.get(key),setItem:(key:string,value:string)=>store.set(key,value)}
  function visit(referrer:string,search='',sessionStorage:unknown=storage){
    const events:string[]=[]
    const location=new URL('https://vltansky.com/zp/'+search)
    const t=runInNewContext(withPostHog+'\ntelemetry',{window:new EventTarget(),location,navigator:{},sessionStorage,
      document:Object.assign(new EventTarget(),{referrer,querySelector:()=>null}),URL,URLSearchParams,crypto,performance,
      fetch:async(_:string,{body}:{body:string})=>events.push(...each(body))})
    location.search='?utm_source=changed'
    t.frame(.1,true,1,'walk')
    t.flush()
    t.ready()
    store.delete('zp-opened')
    assert.doesNotMatch(events.join('')+[...store.values()].join(''),/secret|changed/)
    const sent=events.map(body=>JSON.parse(body))
    assert.deepEqual(sent.map(e=>e.event),['zp_open','zp_started','zp_play','zp_ready'])
    const fields=sent.map(e=>Object.fromEntries(Object.entries(e.properties).filter(([k])=>/^(referrer|referring_domain|utm_)/.test(k))))
    assert.deepEqual(fields,[fields[0],fields[0],fields[0],{}])
    return fields[0]
  }
  const tagged=visit('https://user:secret@News.example/story?token=secret#secret',
    '?utm_source=mail&utm_medium=email&utm_campaign=summer+trip&utm_content=photo&utm_term=map&utm_id=secret&key=secret')
  assert.deepEqual(tagged,{referrer:'https://news.example/story',referring_domain:'news.example',
    utm_source:'mail',utm_medium:'email',utm_campaign:'summer trip',utm_content:'photo',utm_term:'map'})
  const direct={referrer:'direct',referring_domain:'direct'}
  assert.deepEqual(visit('','?telemetry=probe'),direct)
  assert.deepEqual(visit('https://vltansky.com/zp/','?utm_source=other'),tagged)
  store.clear()
  assert.deepEqual(visit(''),direct)
  assert.deepEqual(visit('https://other.example/'),direct)
  const blocked={getItem(){throw Error()},setItem(){throw Error()}}
  assert.deepEqual(visit('invalid','?utm_source=link',blocked),{...direct,utm_source:'link'})
  assert.deepEqual(visit('data:text/plain,secret','',blocked),direct)
})

test('a check that passes for a person is still labelled as automation on the live site',async()=>{
  const {runInNewContext}=await import('node:vm')
  const {visitor}=await import('./harness.mjs')
  function visit(href:string){
    const events:string[]=[]
    class Navigator{get webdriver(){return true}}
    const location=new URL(href),navigator=new Navigator()
    const context={window:new EventTarget(),document:Object.assign(new EventTarget(),{querySelector:()=>null}),location,navigator,Navigator,
      history:{state:null,replaceState:(_state:unknown,_title:string,next:string)=>{location.href=new URL(next,location).href}},
      URL,URLSearchParams,crypto,fetch:async(_url:string,{body}:{body:string})=>{events.push(...each(body))}}
    // Playwright sends init scripts to the page as source, so outer variables would be lost there too.
    runInNewContext('('+visitor.init+')()',context)
    runInNewContext(source,context)
    return {href:location.href,webdriver:navigator.webdriver,sent:events.map(body=>JSON.parse(body).properties)}
  }
  for(const url of ['https://mistoua.com/?touch=1#damba','https://vltansky.com/zp/','https://www.vltansky.com/zp/index.html?touch=1#damba']){
    const {href,webdriver,sent}=visit(url)
    assert.equal(webdriver,false,'the game still sees a person')
    assert.deepEqual(sent.map(p=>[p.automation,p.probe]),[['yes','yes']],url)
    assert.equal(new URL(href).hash,new URL(url).hash)
    assert.equal(new URL(href).searchParams.get('touch'),new URL(url).searchParams.get('touch'))
  }
  // An explicit label wins, and local checks keep the exact URL they opened.
  for(const url of ['https://www.vltansky.com/zp/?telemetry=probe','http://127.0.0.1:5173/zp/?inspect=qa#damba']){
    assert.equal(visit(url).href,url)
  }
})

test('a recovery includes backoff and failed attempts, and repeats are measured independently',async()=>{
  const {connectionMeter}=await import('../src/telemetry.ts')
  const events:any[]=[]
  const m=connectionMeter((event,data)=>events.push({event,...data}))
  m.close(1006,'transport',10)
  m.close(1006,'transport',20)
  m.welcome(100)
  m.close(4004,'idle_timeout',1100)
  m.close(1006,'transport',2400)
  m.welcome(4600)
  m.close(4004,'idle_timeout',5600)
  m.welcome(6700,false)
  assert.deepEqual(events,[
    {event:'zp_join_failed',code:1006,reason:'transport'},
    {event:'zp_connected',failed_attempts:2},
    {event:'zp_disconnect',code:4004,reason:'idle_timeout',connected_ms:1000},
    {event:'zp_reconnect',code:4004,reason:'idle_timeout',duration_ms:3500,attempts:2},
    {event:'zp_disconnect',code:4004,reason:'idle_timeout',connected_ms:1000},
    {event:'zp_reconnect',code:4004,reason:'idle_timeout',duration_ms:1100,attempts:1,room_changed:0}
  ])
  m.close(1006,'transport',7700)
  m.reset()
  m.welcome(9000)
  assert.deepEqual(events.at(-1),{event:'zp_connected'})
})

test('lag reports separate socket RTT from follower gaps and never bridge a host switch',async()=>{
  const events:unknown[]=[]
  const lag=lagMeter((event,data)=>events.push({event,...data}))
  lag.pong(60,100)
  lag.check(150)
  lag.pong(160,200)
  lag.sample('first',200)
  lag.sample('first',400)
  lag.sample('first',1010)
  lag.sample('second',30100)
  assert.equal(events.length,0)
  lag.flush()
  lag.reset()
  assert.deepEqual(events,[{event:'zp_lag',pongs:2,rtt_avg_ms:110,rtt_max_ms:160,
    browser_stalls:0,stalled_pongs:0,network_pongs:2,network_rtt_avg_ms:110,network_rtt_max_ms:160,
    gaps:2,gap_avg_ms:405,gap_max_ms:610,late:1,expired:0}])
  lag.sample('first',31000)
  lag.expire(32510)
  lag.reset()
  lag.flush()
  assert.deepEqual(events[1],{event:'zp_lag',pongs:0,browser_stalls:0,stalled_pongs:0,network_pongs:0,gaps:1,gap_avg_ms:1510,gap_max_ms:1510,late:1,expired:1})
})

test('a blocked browser and a slow round trip stay separate even if the pong runs before the timer',async()=>{
  const reports:any[]=[]
  const lag=lagMeter((_event,data)=>reports.push(data))
  lag.check(0)
  lag.pong(5880,5880)
  // The timer caught up before a second queued reply. It was blocked by the same stall.
  lag.check(5890)
  lag.pong(5600,5900)
  for(let t=5950;t<=11900;t+=50)lag.check(t)
  lag.pong(6000,11900)
  lag.pong(40,11940)
  lag.reset()
  lag.flush()
  assert.deepEqual(reports,[{pongs:4,rtt_avg_ms:4380,rtt_max_ms:6000,gaps:0,late:0,expired:0,
    browser_stalls:1,browser_stall_max_ms:5830,stalled_pongs:2,stalled_rtt_max_ms:5880,
    network_pongs:2,network_rtt_avg_ms:3020,network_rtt_max_ms:6000}])
})

test('a stalled reply never invents a network estimate and hidden time is discarded',async()=>{
  const reports:any[]=[]
  const lag=lagMeter((_event,data)=>reports.push(data))
  lag.check(0)
  lag.check(5900)
  lag.pong(5901,5901)
  lag.reset()
  lag.flush()
  assert.equal(reports[0].network_pongs,0)
  assert.equal(reports[0].network_rtt_max_ms,undefined)
  assert.equal(reports[0].stalled_pongs,1)
  lag.check(90000)
  lag.pong(35,90035)
  lag.reset()
  lag.flush()
  assert.equal(reports[1].browser_stalls,0)
  assert.equal(reports[1].network_rtt_avg_ms,35)
  lag.check(91000)
  lag.check(93500)
  lag.reset()
  lag.flush()
  assert.equal(reports[2].browser_stall_max_ms,2450)
  assert.equal(reports[2].pongs,0)
})

test('a ping spanning the reporting boundary keeps its stall, a later ping starts clean',async()=>{
  const reports:any[]=[]
  const lag=lagMeter((_event,data)=>reports.push(data))
  lag.sample('host',0)
  lag.check(299500)
  lag.check(300000)
  lag.sample('host',300000)
  lag.pong(510,300010)
  lag.check(301000)
  lag.pong(20,301020)
  lag.reset()
  lag.flush()
  assert.equal(reports[0].browser_stalls,1)
  assert.equal(reports[1].stalled_pongs,1)
  assert.equal(reports[1].network_rtt_max_ms,20)
})

test('controlled travel survives street handoff without counting jumps or duplicating city movement',()=>{
  const records:any[]=[]
  const m=movementMeter((event,data)=>records.push({event,...data}))
  m('street','drive',50)
  m('street','walk',.1)
  assert.equal(records.length,0)
  m('street','walk',.2)
  for(let i=0;i<9;i++)m('street','drive',1)
  assert.equal(records.length,1)
  m('city','drive',1)
  m('city','drive',1)
  assert.deepEqual(records,[{event:'zp_first_move',stage:'street',mode:'walk'},
    {event:'zp_first_drive',stage:'city',mode:'drive'}])
})

test('city driving counts first movement and first drive once',()=>{
  const records:string[]=[]
  const sample=movementMeter(event=>records.push(event))
  sample('city','drive',6)
  sample('city','drive',5)
  assert.deepEqual(records,['zp_first_move','zp_first_drive'])
})

test('events share a run and send only bounded asset, exposure and stage labels',async()=>{
  const {runInNewContext}=await import('node:vm')
  const events:any[]=[]
  let visible!:(entries:object[])=>void
  class IntersectionObserver{
    constructor(fn:typeof visible){visible=fn}
    observe(){}
    unobserve(){}
  }
  const t=runInNewContext(source+'\ntelemetry',{window:new EventTarget(),document:Object.assign(new EventTarget(),{querySelector:()=>null}),
    location:new URL('https://vltansky.com/zp/'),navigator:{},URLSearchParams,crypto,performance,IntersectionObserver,
    fetch:async(_:string,{body}:{body:string})=>events.push(...each(body).map(one=>JSON.parse(one)))})
  const target={id:'private'}
  t.expose(target,'games')
  t.ready()
  visible([{target,intersectionRatio:.2}])
  assert.equal(events.length,2)
  visible([{target,intersectionRatio:1},{target,intersectionRatio:1}])
  t.used('weather','rain')
  t.loading('street',5)
  t.loading('street',50)
  t.loading('city',1)
  t.asset('map','timeout')
  t.asset('map','timeout')
  t.asset('texture')
  t.confirmed()
  t.confirmed()
  assert.deepEqual(events.map(e=>e.event),['zp_open','zp_ready','zp_stage','zp_stage','zp_asset_error','zp_asset_error','zp_chat_confirmed','zp_chat_confirmed'])
  assert.ok(events.every(e=>e.properties.run===events[0].properties.run))
  assert.deepEqual(events.slice(-2).map(e=>e.properties.sequence),[1,2])
  t.asset('link','load','modulepreload')
  t.asset('link','load','modulepreload')
  t.asset('link','load','private')
  assert.deepEqual(events.slice(-2).map(e=>e.properties.kind),['modulepreload',undefined])
  t.asset('map','http',undefined,429)
  assert.deepEqual([events.at(-1)!.properties.reason,events.at(-1)!.properties.status],['http',429])
  assert.ok(!JSON.stringify(events).includes('private'))
})

test('the active minute spans checkpoints but excludes pause and idle',()=>{
  const records:string[]=[]
  const sample=meter(event=>records.push(event))
  for(let i=0;i<100;i++)sample.frame(1,false,1,'walk')
  for(let i=0;i<100;i++)sample.frame(1,true,0,'walk')
  for(let i=0;i<59;i++)sample.frame(1,true,1,'walk')
  sample.flush()
  assert.ok(!records.includes('zp_active60'))
  for(let i=0;i<65;i++)sample.frame(1,true,1,'drive')
  assert.equal(records.filter(e=>e==='zp_active60').length,1)
})

test('chat exposure observes the corner button players see, and the phone menu entry',async()=>{
  const {runInNewContext}=await import('node:vm')
  const source=stripTypeScriptTypes(readFileSync('src/cityChat.ts','utf8')).replace(/^import .*$/gm,'').replace('export ','')
  for(const touch of [false,true]){
    const observed:string[]=[]
    const elements=new Map<string,object>()
    const blank=(id:string)=>({id,append(){},prepend(){},setAttribute(){},after(){},querySelector:item,querySelectorAll:()=>[],addEventListener(){}})
    const item=(id:string):object|undefined=>{
      if(!elements.has(id))elements.set(id,blank(id))
      return elements.get(id)
    }
    const create=runInNewContext(source+'\ncityChat',{document:Object.assign(new EventTarget(),{createElement:blank,getElementById:item}),
      window:new EventTarget(),contributing:'',tr:(text:string)=>text,icon:()=>"",tagPicker:()=>({}),telemetry:{expose:(target:Element)=>observed.push(target.id)}})
    create({touch},()=>{},()=>{})
    assert.deepEqual(observed,touch?['chatMenu','barChat']:['barChat'])
  }
})

test('a playable street is distinct from direct loading even after a background transition',()=>{
  const events:any[]=[]
  const load=loadingMeter((event,data)=>events.push({event,...data}))
  load.boot(true,true)
  load.at('street',40)
  load.street()
  load.at('city',20)
  load.leave(3000)
  assert.deepEqual(events[0],{event:'zp_street',graphics:'low',retry:1})
  assert.equal(events[1].starter,1)
  assert.equal(load.status().stage,'city')
  load.ready()
  assert.equal(load.status().stage,'ready')
})

test('coarse runtime properties are bounded, classify OS/webview/DPR, and never leak raw UA',async()=>{
  const {runInNewContext}=await import('node:vm')
  function sample(navigator:object,devicePixelRatio?:number){
    const events:any[]=[]
    const window=Object.assign(new EventTarget(),devicePixelRatio===undefined?{}:{devicePixelRatio})
    const document=Object.assign(new EventTarget(),{querySelector:()=>null})
    const t=runInNewContext(source+'\ntelemetry',{window,document,location:{origin:'https://vltansky.com',pathname:'/zp/',search:''},
      navigator,URLSearchParams,crypto,performance,
      fetch:async(_url:string,{body}:{body:string})=>{events.push(...each(body).map(one=>JSON.parse(one)))}})
    t.ready(0)
    t.input()
    t.frame(.02,true,1,'drive','Tavria','medium')
    t.flush()
    t.crowd(7,120)
    t.clues(()=>({place:'april',peers_10s:3,programs_10s:20,peer_age_s:1}))
    t.fault('runtime',new Error('secret'))
    document.dispatchEvent(new Event('webglcontextlost'))
    return events
  }
  const cases:[object,number|undefined,{device:string,os:string,webview:string,dpr:number}][]=[
    [{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'},3,{device:'phone',os:'ios',webview:'no',dpr:3}],
    [{userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',maxTouchPoints:5},2,{device:'phone',os:'ios',webview:'no',dpr:2}],
    [{userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36'},2.625,{device:'phone',os:'android',webview:'no',dpr:3}],
    [{userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',maxTouchPoints:0},2,{device:'desktop',os:'mac',webview:'no',dpr:2}],
    [{userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36'},1.25,{device:'desktop',os:'win',webview:'no',dpr:1}],
    [{userAgent:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36'},1.5,{device:'desktop',os:'linux',webview:'no',dpr:2}],
    [{userAgent:'CustomBox/1.0 Online'},4,{device:'desktop',os:'other',webview:'no',dpr:3}],
    [{},0,{device:'desktop',os:'other',webview:'no',dpr:1}],
    [{},NaN,{device:'desktop',os:'other',webview:'no',dpr:1}],
    [{},-2,{device:'desktop',os:'other',webview:'no',dpr:1}],
    [{},Infinity,{device:'desktop',os:'other',webview:'no',dpr:1}],
    // In-app WebViews across platforms
    [{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 325.0.0'},3,{device:'phone',os:'ios',webview:'yes',dpr:3}],
    [{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'},3,{device:'phone',os:'ios',webview:'yes',dpr:3}],
    [{userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36'},2,{device:'phone',os:'android',webview:'yes',dpr:2}],
    [{userAgent:'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 Telegram/10.9'},3,{device:'phone',os:'android',webview:'yes',dpr:3}],
    [{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 [FBAN/FBIOS;FBAV/450.0]'},2,{device:'phone',os:'ios',webview:'yes',dpr:2}],
    [{userAgent:'Mozilla/5.0 (Linux; Android 13; Redmi Note 12) AppleWebKit/537.36 BytedanceWebview/d8a21c6'},2,{device:'phone',os:'android',webview:'yes',dpr:2}],
    [{userAgent:'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Viber/22.0.1'},2,{device:'phone',os:'android',webview:'yes',dpr:2}],
    [{userAgent:'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Line/14.2.0'},2,{device:'phone',os:'android',webview:'yes',dpr:2}],
    // Non-Safari iOS browsers must not be flagged as in-app WebViews
    [{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.88 Mobile/15E148 Safari/604.1'},3,{device:'phone',os:'ios',webview:'no',dpr:3}],
  ]
  const allowedOs=new Set(['ios','android','mac','win','linux','other'])
  for(const [nav,ratio,expected] of cases){
    const events=sample(nav,ratio)
    const names=events.map(e=>e.event)
    const {near,online}=events.find(e=>e.event==='zp_fault').properties
    assert.deepEqual([near,online],[7,120])
    // Only a lost picture carries what appeared just before it.
    assert.deepEqual(events.filter(e=>e.event==='zp_fault').map(({properties:p})=>[p.issue,p.place,p.peers_10s,p.programs_10s,p.peer_age_s]),
      [['runtime',undefined,undefined,undefined,undefined],['webgl','april',3,20,1]])
    assert.ok(names.includes('zp_open')&&names.includes('zp_ready')&&names.includes('zp_play')&&names.includes('zp_fault'))
    for(const e of events){
      const {device,os,webview,dpr}=e.properties
      assert.deepEqual({device,os,webview,dpr},expected,JSON.stringify(nav))
      assert.ok(allowedOs.has(os))
      assert.ok(webview==='yes'||webview==='no')
      assert.ok(dpr===1||dpr===2||dpr===3)
    }
    const serialized=JSON.stringify(events)
    const raw=(nav as {userAgent?:string}).userAgent
    if(raw&&raw.length>8)assert.ok(!serialized.includes(raw),'raw userAgent must never be transmitted')
    assert.ok(!serialized.includes('Pixel')&&!serialized.includes('SM-S918B')&&!serialized.includes('Redmi'))
  }
})

test('zp_open reports browser ID storage outcomes without exposing storage errors',async()=>{
  const {runInNewContext}=await import('node:vm')
  let opened:string|null=null // Every load here is the first of its minute.
  function open(localStorage:unknown,search=''){
    const events:string[]=[]
    runInNewContext(source,{window:new EventTarget(),location:new URL('https://vltansky.com/zp/'+search),
      document:Object.assign(new EventTarget(),{querySelector:()=>null}),navigator:{},localStorage,
      URL,URLSearchParams,crypto,performance,fetch:async(_:string,{body}:{body:string})=>events.push(...each(body))})
    assert.equal(events.length,1)
    opened=null
    assert.doesNotMatch(events[0],/private-detail/)
    const {event,properties:p}=JSON.parse(events[0])
    assert.equal(event,'zp_open')
    if(p.id_storage!=='reused')assert.equal(p.distinct_id,p.run)
    return p
  }
  let value:string|null=null
  const storage={getItem:(key:string)=>key==='zp-opened'?opened:value,
    setItem:(key:string,v:string)=>{if(key==='zp-opened')opened=v;else value=v}}
  const first=open(storage)
  assert.equal(first.id_storage,'created')
  const next=open(storage)
  assert.equal(next.id_storage,'reused')
  assert.equal(next.distinct_id,first.run)
  value=first.run+':1'
  assert.equal(open(storage).id_storage,'rotated')
  value='private-detail'
  assert.equal(open(storage).id_storage,'replaced')
  const fail=()=>{throw Error('private-detail')}
  assert.equal(open({getItem:fail}).id_storage,'read_failed')
  assert.equal(open({getItem:()=>null,setItem:fail}).id_storage,'write_failed')
  assert.equal(open({getItem:()=>null,setItem:()=>{}}).id_storage,'verify_failed')
  let reads=0
  assert.equal(open({getItem:()=>{reads++;return null}},'?telemetry=probe').id_storage,undefined)
  assert.equal(reads,0)
})

test('zp_open says how the page was opened, so a reload loop can be told apart',async()=>{
  const {runInNewContext}=await import('node:vm')
  function open({type='navigate',page={},framed=false,tab={},timing=true}:{type?:string;page?:object;framed?:boolean;tab?:unknown;timing?:boolean}){
    const events:string[]=[],window=Object.assign(new EventTarget(),{top:null as unknown})
    window.top=framed?{}:window
    runInNewContext(source,{window,location:new URL('https://vltansky.com/zp/'),
      document:Object.assign(new EventTarget(),{querySelector:()=>null,referrer:'',...page}),navigator:{},sessionStorage:tab,
      performance:{now:()=>1,...timing?{getEntriesByType:()=>[{type}]}:{}},
      URL,URLSearchParams,crypto,fetch:async(_:string,{body}:{body:string})=>events.push(...each(body))})
    const {nav,shown,framed:inside,tab_seen}=JSON.parse(events[0]).properties
    return {nav,shown,framed:inside,tab_seen}
  }
  const saved=new Map<string,string>()
  const tab={getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,v:string)=>{saved.set(k,v)}}
  assert.deepEqual(open({tab}),{nav:'navigate',shown:'visible',framed:'no',tab_seen:'no'})
  assert.deepEqual(open({tab,type:'reload',page:{hidden:true}}),{nav:'reload',shown:'hidden',framed:'no',tab_seen:'yes'})
  // A page the browser prepares ahead of a click is hidden too, but nobody reloads it.
  assert.equal(open({tab,page:{hidden:true,prerendering:true}}).shown,'prerender')
  assert.equal(open({tab,framed:true}).framed,'yes')
  // Storage that forgets between loads would also disarm the once-in-ten-minutes reload guards.
  assert.equal(open({type:'reload',tab:{getItem:()=>null,setItem:()=>{}}}).tab_seen,'no')
  assert.equal(open({tab:{getItem(){throw Error('blocked')}}}).tab_seen,'blocked')
  assert.equal(open({tab,timing:false}).nav,'unknown')
  assert.equal(open({tab,type:'private-detail'}).nav,'unknown')
})

test('zp_open names the browser coarsely and never sends its version',async()=>{
  const {runInNewContext}=await import('node:vm')
  const mac='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ',webkit='AppleWebKit/605.1.15 (KHTML, like Gecko) '
  const blink=mac+'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.7.7.7 Safari/537.36',phone='Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) '+webkit
  for(const [userAgent,expected] of [
    [mac+webkit+'Version/26.1 Safari/605.1.15','safari'],
    [phone+'Version/26.1 Mobile/15E148 Safari/604.1','safari'],
    [blink,'chrome'],
    [phone+'CriOS/143.7.7.7 Mobile/15E148 Safari/604.1','chrome'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:145.0) Gecko/20100101 Firefox/145.0','firefox'],
    [phone+'FxiOS/145.0 Mobile/15E148 Safari/605.1.15','firefox'],
    // Built on Chrome or Safari, but with their own way of opening pages ahead.
    [blink+' Edg/143.7.7.7','other'],
    [blink+' OPR/127.0.0.0','other'],
    [phone+'EdgiOS/143.7.7.7 Version/26.1 Mobile/15E148 Safari/604.1','other'],
    ['Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/143.7.7.7 Mobile Safari/537.36','other'],
    [phone+'Mobile/15E148 Instagram 400.0','other'],
    [undefined,'other']
  ]){
    const events:string[]=[]
    runInNewContext(source,{window:new EventTarget(),location:new URL('https://vltansky.com/zp/'),
      document:Object.assign(new EventTarget(),{querySelector:()=>null}),navigator:{userAgent},
      URL,URLSearchParams,crypto,performance,fetch:async(_:string,{body}:{body:string})=>events.push(...each(body))})
    assert.equal(JSON.parse(events[0]).properties.browser,expected,userAgent)
    assert.doesNotMatch(events[0],/143\.7|Mozilla|AppleWebKit/)
  }
})

test('photo referrals classify this entry and controlled play without photo contents or tokens',async()=>{
  const {runInNewContext}=await import('node:vm')
  const data=new Map<string,string>()
  const storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,v:string)=>data.set(key,v)}
  function visit(search:string,localStorage:unknown=storage){
    const events:string[]=[]
    const location=new URL('https://vltansky.com/zp/'+search+'#photo/secret')
    const t=runInNewContext(source+'\ntelemetry',{window:new EventTarget(),location,navigator:{},sessionStorage:storage,
      document:Object.assign(new EventTarget(),{querySelector:()=>null}),URL,URLSearchParams,crypto,performance,localStorage,
      fetch:async(_:string,{body}:{body:string})=>events.push(...each(body))})
    t.frame(.1,true,1,'walk')
    t.move('city','walk',.3)
    t.move('city','walk',.5)
    t.photoShare('handoff','story','gallery','photo')
    data.delete('zp-opened')
    assert.doesNotMatch(events.join(''),/secret/)
    return events.map(body=>JSON.parse(body))
  }
  const first=visit('?season=summer&via=photo')
  assert.deepEqual(first.map(e=>e.event),['zp_open','zp_started','zp_first_move','zp_photo_share'])
  for(const {properties:p} of first.slice(0,3)){
    assert.equal(p.photo_source,'photo')
    assert.equal(p.photo_visitor,'new')
  }
  const share=first[3].properties
  assert.deepEqual([share.action,share.format,share.surface,share.link],['handoff','story','gallery','photo'])
  const next=visit('?via=published')[2].properties
  assert.equal(next.photo_visitor,'returning')
  assert.equal(next.photo_source,'published')
  assert.equal(visit('?via=transfer')[2].properties.photo_source,'transfer')
  assert.equal(visit('?via=photo',{})[2].properties.photo_visitor,'unknown')
  for(const query of ['','?via=secret'])assert.equal(visit(query)[2].properties.photo_source,undefined)
})

test('the Android app is told apart, its first start counts once and downloads name their button',async()=>{
  const {runInNewContext}=await import('node:vm')
  // Without the last opening, so that no start here counts as a quick reload.
  const store=(loops=false)=>{
    const data=new Map<string,string>()
    return {getItem:(k:string)=>k==='zp-opened'&&!loops?null:data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)}}
  }
  // Advance the simulated phone clock independently of the test runner.
  let now=Date.UTC(2026,0,1)
  function open(referrer:string,localStorage:unknown,sessionStorage:unknown=store(),search='',click?:object,standalone=false,runMs=1,userAgent=''){
    const events:string[]=[]
    const document=Object.assign(new EventTarget(),{querySelector:()=>null,referrer})
    runInNewContext(source,{window:new EventTarget(),location:new URL('https://www.vltansky.com/zp/'+search),document,navigator:{userAgent},
      Date:{now:()=>now},performance:{now:()=>runMs},
      matchMedia:()=>({matches:standalone}),localStorage,sessionStorage,URL,URLSearchParams,crypto,fetch:async(_:string,{body}:{body:string})=>events.push(...each(body))})
    if(click)document.dispatchEvent(Object.defineProperty(new Event('click'),'target',{value:click}))
    return events.map(body=>JSON.parse(body)).map(({event,properties:p})=>[event,p.app,...p.from?[p.from]:[]])
  }
  const app='android-app://com.vltansky.zp/',phone=store(),tab=store()
  assert.deepEqual(open('',phone),[['zp_open','none']])
  assert.deepEqual(open(app,phone,tab),[['zp_open','android'],['zp_app_first_start','android']])
  // The same tab after sign-in, and a later start.
  assert.deepEqual(open('https://accounts.google.com/',phone,tab),[['zp_open','android']])
  assert.deepEqual(open(app,phone),[['zp_open','android']])
  // Installed within a minute of leaving Chrome: the repeated opening waits, the install does not.
  const quick=store(true)
  open('',quick)
  now+=30_000
  assert.deepEqual(open(app,quick),[['zp_app_first_start','android']])
  // Page uptime starts over on reload. At ten seconds delivery releases
  // the opening even if the previous page was seen less than a minute ago.
  assert.deepEqual(open(app,quick,store(),'',undefined,false,10_000),[['zp_open','android']])
  // A game installed from the site is not the app. The app itself is standalone too.
  assert.deepEqual(open('',store(),store(),'',undefined,true),[['zp_open','standalone']])
  assert.equal(open(app,store(),store(),'',undefined,true)[0][1],'android')
  assert.deepEqual(open('',store(),store(),'',undefined,true,1,'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148 ZaporizhzhiaApp/1.0.0'),[['zp_open','ios']])
  assert.deepEqual(open('',store(),store(),'',undefined,false,1,'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/156.0.0.0 Safari/537.36 ZaporizhzhiaDesktop/1.0.0'),[['zp_open','desktop']])
  // Chrome on the same phone, and other apps that open the link.
  for(const other of ['','https://t.me/','android-app://org.telegram.messenger/','android-app://com.vltansky.zpfake/'])
    assert.deepEqual(open(other,store()),[['zp_open','none']],other)
  // A probe must not use up the one count. Forgetful or blocked storage must not count every start.
  const fresh=store()
  assert.deepEqual(open(app,fresh,store(),'?telemetry=probe'),[['zp_open','android']])
  assert.equal(open(app,fresh).length,2)
  assert.equal(open(app,{getItem:()=>null,setItem(){}}).length,1)
  assert.equal(open(app,{getItem(){throw Error('blocked')}}).length,1)
  const link=(sheet:boolean)=>({closest:(q:string)=>q==='a.androidApk'?{closest:()=>sheet?{}:null}:null})
  assert.deepEqual(open('',store(),store(),'',link(true)).at(-1),['zp_app_download','none','install'])
  assert.deepEqual(open('',store(),store(),'',link(false)).at(-1),['zp_app_download','none','menu'])
  assert.equal(open('',store(),store(),'',{closest:()=>null}).length,1)
})

test('GPU family is probed once even if WebGL is unavailable or fails',async()=>{
  const {runInNewContext}=await import('node:vm')
  for(const tier of ['nvidia','software','unknown','none']){
    let contexts=0,queries=0,released=0
    const gl={
      RENDERER:1,
      getExtension:(name:string)=>name==='WEBGL_lose_context'?{loseContext:()=>released++}:
        tier==='nvidia'?{UNMASKED_RENDERER_WEBGL:2}:null,
      getParameter:(key:number)=>{
        queries++
        if(tier==='unknown')throw new Error('renderer unavailable')
        return key===2?'GeForce GTX 1080':'ANGLE SwiftShader'
      },
    }
    const document={createElement:()=>({getContext:()=>{contexts++;return tier==='none'?null:gl}})}
    const values=runInNewContext(source+'\n;[gpu(),gpu(),gpu()]',{document})
    assert.deepEqual([...values],[tier,tier,tier])
    assert.equal(contexts,1)
    assert.equal(queries,tier==='none'?0:1)
    if(tier==='nvidia'||tier==='software')assert.equal(released,1)
  }
})

test('statistics require a current grant, even on probe links, and withdrawal stops old tabs',async()=>{
  const {runInNewContext}=await import('node:vm')
  const storage=new Map<string,string>()
  const localStorage={getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)}
  const events:string[]=[]
  function open(search='',store:unknown=localStorage,navigator={}){
    const window=new EventTarget()
    runInNewContext(rawSource,{window,document:Object.assign(new EventTarget(),{querySelector:()=>null}),
      location:new URL('https://mistoua.com/'+search),navigator,localStorage:store,URL,URLSearchParams,crypto,performance,
      fetch:async(_:string,{body}:{body:string})=>events.push(...each(body))})
    return window
  }
  for(const link of ['','?telemetry=probe','?telemetry=automation'])open(link)
  assert.equal(events.length,0)
  assert.equal(storage.size,0)
  storage.set('zp-statistics-v1',crypto.randomUUID())
  open('',{getItem(){throw Error('storage unavailable')}})
  open('',localStorage,{globalPrivacyControl:true})
  open('',localStorage,{doNotTrack:'1'})
  assert.equal(events.length,0)
  const tab=open()
  assert.ok(events.length)
  events.length=0
  storage.delete('zp-statistics-v1')
  tab.dispatchEvent(new Event('error'))
  storage.set('zp-statistics-v1',crypto.randomUUID())
  tab.dispatchEvent(new Event('pagehide'))
  assert.equal(events.length,0)
})
