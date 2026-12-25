import {test} from 'node:test'
import assert from 'node:assert/strict'
import {meter} from '../src/telemetry.ts'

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
  assert.deepEqual(records,[{event:'zp_started'},{event:'zp_play',seconds:.3,walk_m:.4,drive_m:3,ride_m:0,fps:10}])
})

test('input starts a stationary session, background flushes once and passenger time checkpoints',()=>{
  const events:string[]=[]
  const m=meter((event,data)=>events.push(event+':'+(data?.ride_m??0)))
  m.input()
  m.frame(.1,true,0,'walk')
  m.frame(.1,false,2,'ride')
  m.flush()
  for(let i=0;i<60;i++)m.frame(.5,true,2,'ride')
  m.flush()
  assert.deepEqual(events,['zp_started:0','zp_play:0','zp_play:120'])
})

test('browser events omit private values and respect storage, privacy and offline boundaries',async()=>{
  const {runInNewContext}=await import('node:vm')
  const {stripTypeScriptTypes}=await import('node:module')
  const {readFileSync}=await import('node:fs')
  const source=stripTypeScriptTypes(readFileSync('src/telemetry.ts','utf8')).replaceAll('export ','')
  function visit(origin:string,search='',navigator={},pathname='/zp/'){
    const events:string[]=[]
    const window=new EventTarget()
    const document=Object.assign(new EventTarget(),{querySelector:()=>null})
    runInNewContext(source,{window,document,location:{origin,pathname,search},navigator,URLSearchParams,crypto,
      fetch:async(_url:string,{body}:{body:string})=>{events.push(body);throw Error('blocked')}})
    for(let i=0;i<2;i++)window.dispatchEvent(Object.assign(new Event('error'),{error:new Error('private-text')}))
    return events
  }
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
  const bodies=visit(site)
  assert.equal(JSON.parse(bodies[0]).properties.automation,'no')
  assert.deepEqual(bodies.map(body=>JSON.parse(body).event),['zp_open','zp_fault'])
  assert.ok(!bodies.join('').includes('private-text'))
})

test('a check that passes for a person is still labelled as automation on the live site',async()=>{
  const {runInNewContext}=await import('node:vm')
  const {stripTypeScriptTypes}=await import('node:module')
  const {readFileSync}=await import('node:fs')
  const {visitor}=await import('./harness.mjs')
  const source=stripTypeScriptTypes(readFileSync('src/telemetry.ts','utf8')).replaceAll('export ','')
  function visit(href:string){
    const events:string[]=[]
    class Navigator{get webdriver(){return true}}
    const location=new URL(href),navigator=new Navigator()
    const context={window:new EventTarget(),document:Object.assign(new EventTarget(),{querySelector:()=>null}),location,navigator,Navigator,
      history:{state:null,replaceState:(_state:unknown,_title:string,next:string)=>{location.href=new URL(next,location).href}},
      URL,URLSearchParams,crypto,fetch:async(_url:string,{body}:{body:string})=>{events.push(body)}}
    // Playwright sends init scripts to the page as source, so outer variables would be lost there too.
    runInNewContext('('+visitor.init+')()',context)
    runInNewContext(source,context)
    return {href:location.href,webdriver:navigator.webdriver,sent:events.map(body=>JSON.parse(body).properties)}
  }
  for(const url of ['https://vltansky.com/zp/','https://www.vltansky.com/zp/index.html?touch=1#damba']){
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
  m.welcome(100)
  m.close(4004,'idle_timeout',1100)
  m.close(1006,'transport',2400)
  m.welcome(4600)
  m.close(4004,'idle_timeout',5600)
  m.welcome(6700)
  assert.deepEqual(events,[
    {event:'zp_connected'},
    {event:'zp_disconnect',code:4004,reason:'idle_timeout',connected_ms:1000},
    {event:'zp_reconnect',code:4004,reason:'idle_timeout',duration_ms:3500,attempts:2},
    {event:'zp_disconnect',code:4004,reason:'idle_timeout',connected_ms:1000},
    {event:'zp_reconnect',code:4004,reason:'idle_timeout',duration_ms:1100,attempts:1}
  ])
  m.close(1006,'transport',7700)
  m.reset()
  m.welcome(9000)
  assert.deepEqual(events.at(-1),{event:'zp_connected'})
})
