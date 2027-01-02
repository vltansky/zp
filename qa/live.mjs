// A warm game session: Chrome and the game stay loaded between commands, so a
// probe takes a second instead of a fresh start, up to a minute without a graphics card.
//   node qa/live.mjs start [--hash id] [--query qa&reference] [--base url] [--size 640x360] [--mobile]
//     --reel: summer game with fixed-step hooks for pnpm reel --live
//     --mobile: touch phone at 390x844, or another --size; the on-screen stick and buttons appear
//   node qa/live.mjs eval 'sim.player.x'          JSON result of a page expression
//   node qa/live.mjs jump <place id> ['{"yaw":1,"pitch":0,"fov":62}']  jump, then settle
//   node qa/live.mjs jump '{"x":965,"z":1031,"yaw":-0.9}'  any spot, or an entry of qa/cameras.json
//     The reply holds where the player really stands and the nearest named place: compare before you trust a shot.
//   node qa/live.mjs key KeyW [frames]            press a key, or hold it for that many frames
//   node qa/live.mjs shot [name]                  screenshot to dist/qa/live/<name>.png
//   node qa/live.mjs size 1280x720              a larger view for a detailed shot; software frames then take three times longer
//   node qa/live.mjs run probe.mjs [args...]      default export ({page,evaluate,settle,jumpTo,shot},...args)
//   node qa/live.mjs settle | errors | reload | status | stop
// The game stands still between commands, so an idle session leaves the
// processor to other work. To let time pass, hold a key or run a probe that waits.
// reload rebuilds the standalone when sources changed. Every reply says
// whether the loaded build is older than the sources (stale:true).
import {spawn} from 'node:child_process'
import {createHash,randomBytes} from 'node:crypto'
import {openSync} from 'node:fs'
import {mkdir,readFile,rm,writeFile} from 'node:fs/promises'
import {createServer,request} from 'node:http'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {launch,openGame,loadGame,settle,jumpTo,shot,staleBuild,standalone,hashStandalone} from './harness.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const dir=join(root,'dist/qa')
// Outside dist/, which `pnpm build` empties: losing this record would leave Chrome running with no way to reach it. One per worktree.
// A task-local preview must never reuse or stop the developer's interactive session.
const file=process.env.ZP_LIVE_FILE&&resolve(process.env.ZP_LIVE_FILE)
const session=join(tmpdir(),'zp-live-'+createHash('sha256').update(file?root+'\0'+file:root).digest('hex').slice(0,12))
const stateFile=session+'.json'
const logFile=session+'.log'
const [command='status',...rest]=process.argv.slice(2)
const option=(name,fallback)=>{const i=rest.indexOf('--'+name);return i<0?fallback:rest[i+1]}

// Keeps animation frames back while no command is running.
function pausable(){
  const raf=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window)
  let held=false,id=0
  const waiting=new Map(),live=new Map()
  const ask=(n,f)=>live.set(n,raf(t=>{live.delete(n);if(held)waiting.set(n,f);else f(t)}))
  window.requestAnimationFrame=f=>{const n=++id;if(held)waiting.set(n,f);else ask(n,f);return n}
  window.cancelAnimationFrame=n=>{waiting.delete(n);if(live.has(n)){cancel(live.get(n));live.delete(n)}}
  window.__hold=on=>{held=on;if(!on){const all=[...waiting];waiting.clear();for(const [n,f] of all)ask(n,f)}}
}

async function serve(){
  const token=randomBytes(16).toString('hex')
  const base=option('base')
  const mobile=rest.includes('--mobile')
  const [width,height]=option('size',mobile?'390x844':'640x360').split('x').map(Number)
  const reel=rest.includes('--reel')
  const load={base,file,query:option('query',reel?'qa&reel&season=summer':'qa&reference'),hash:option('hash',reel?'home':undefined),idle:!reel,drain:true,timeout:900_000}
  // Probes look at a place, not at how it streams in.
  const quick={frames:2,drain:true}
  const browser=await launch(reel?{args:['--enable-gpu']}:undefined)
  const {page,errors}=await openGame(browser,{...load,init:pausable,viewport:{width,height},hasTouch:mobile,isMobile:mobile,console:true,maxLength:500}).catch(async e=>{await browser.close();throw e})
  let build=base?undefined:await hashStandalone(file)
  const stale=async()=>!base&&await staleBuild(build.path)
  const evaluate=(fn,arg)=>page.evaluate(fn,arg)
  const handlers={
    eval:async({expression})=>({value:await page.evaluate(expression)}),
    settle:async()=>{await settle(page,quick);return {}},
    jump:async({place,pose})=>{await jumpTo(page,place,pose,quick);return page.evaluate(()=>{
      const p=sim.player,away=q=>Math.hypot(q.p[0]-p.x,q.p[1]-p.z)
      const near=sim.city.places.reduce((a,b)=>away(a)<=away(b)?a:b)
      return {pose:{x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch},nearest:{id:near.id,name:near.name,metres:Math.round(away(near))}}
    })},
    key:async({code,frames})=>{
      const until=await page.evaluate(()=>sim.stats.frames)+(frames||1)
      await page.keyboard.down(code)
      try{await page.waitForFunction(n=>sim.stats.frames>=n,until,{timeout:120_000})}finally{await page.keyboard.up(code)}
      return page.evaluate(()=>{const {x,z,yaw,speed,drive}=sim.player;return {player:{x,z,yaw,speed,drive}}})
    },
    shot:async({name='live'})=>({path:await shot(page,join(dir,'live'),name)}),
    size:async({width,height})=>{await page.setViewportSize({width,height});await settle(page,quick);return {width,height}},
    errors:async()=>({errors:errors.splice(0)}),
    reload:async()=>{
      // The same address with a #hash only scrolls: the page would keep the old build.
      await page.goto('about:blank')
      await loadGame(page,load)
      if(!base)build=await hashStandalone(file)
      return {sha256:build?.sha256}
    },
    // Imported fresh on every call, so an edited probe runs without restarting Chrome.
    run:async({file,args=[]})=>{
      const module=await import(pathToFileURL(resolve(file)).href+'?t='+Date.now())
      return {value:await module.default({page,evaluate,errors,build,stale,settle:o=>settle(page,{...quick,...o}),jumpTo:(p,pose,o)=>jumpTo(page,p,pose,{...quick,...o}),shot:name=>shot(page,join(dir,'live'),name)},...args)}
    },
    status:async()=>({url:page.url(),mobile,sha256:build?.sha256,frames:await page.evaluate(()=>sim.stats.frames)}),
    stop:async()=>({stopped:true}),
  }
  const hold=on=>page.evaluate(on=>__hold(on),on).catch(()=>{})
  // Commands may overlap: the last one to finish stops the frames.
  let active=0
  await hold(true)
  const server=createServer(async(req,res)=>{
    let body=''
    for await(const chunk of req)body+=chunk
    const reply=(status,data)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(data))}
    if(req.headers['x-live-token']!==token)return reply(403,{error:'bad token'})
    const name=req.url.slice(1)
    if(!handlers[name])return reply(404,{error:'unknown command '+name})
    if(reel&&active&&!['status','stop'].includes(name))return reply(409,{error:'Reel session busy'})
    // Close only after the reply is out: checking for staleness can outlast any fixed delay, and the caller would report a lost session.
    if(name==='stop')res.once('finish',async()=>{await browser.close();await rm(stateFile,{force:true});process.exit(0)})
    // A plain read needs no new frame.
    const frames=!['status','errors','stop'].includes(name)
    let released=false
    const release=()=>{released=true;if(!active++)return hold(false)}
    // Most expressions only read a value. Give frames to one that waits for them.
    const later=name==='eval'?setTimeout(release,300):undefined
    if(frames&&!later)await release()
    try{reply(200,{...await handlers[name](JSON.parse(body||'{}')),stale:await stale(),errorCount:errors.length})}
    catch(e){reply(500,{error:String(e.stack??e).slice(0,4000),stale:await stale()})}
    finally{clearTimeout(later);if(released&&!--active)await hold(true)}
  }).listen(0,'127.0.0.1')
  await new Promise(r=>server.once('listening',r))
  await writeFile(stateFile,JSON.stringify({port:server.address().port,token,pid:process.pid,base:base??file??standalone,sha256:build?.sha256}))
  browser.on('disconnected',async()=>{await rm(stateFile,{force:true});process.exit(1)})
}

async function state(){
  return JSON.parse(await readFile(stateFile,'utf8').catch(()=>'null'))
}

async function send(name,payload){
  const s=await state()
  if(!s)throw Error('No live session. Start one: node qa/live.mjs start [--hash place]')
  // A software-rendered take may exceed fetch's five-minute header deadline.
  const {data,ok}=await new Promise((done,fail)=>{
    const req=request({hostname:'127.0.0.1',port:s.port,path:'/'+name,method:'POST',headers:{'x-live-token':s.token}},res=>{
      let body=''
      res.setEncoding('utf8')
      res.on('data',part=>body+=part)
      res.on('error',fail)
      res.on('end',()=>{
        try{done({data:JSON.parse(body),ok:res.statusCode===200})}catch(e){fail(e)}
      })
    })
    req.on('error',fail)
    req.end(JSON.stringify(payload))
  }).catch(async e=>{
    // Only a refused connection proves the session ended. A busy one keeps its record, so it can still be stopped.
    if(e.code!=='ECONNREFUSED')throw Error(`Live session did not answer (${e.code??e.message}). Try again, or stop its process: kill ${s.pid}`)
    await rm(stateFile,{force:true})
    throw Error(`Live session is gone (see ${logFile}). Start it again.`)
  })
  console.log(JSON.stringify(data,null,1))
  if(data.stale)console.error('Build is older than sources: node qa/live.mjs reload')
  if(!ok)process.exitCode=1
}

async function start(){
  if(await state()){
    const failure=await send('status',{}).then(()=>undefined,e=>e)
    if(!failure)return console.error('Already running; stop it first to change options.')
    if(await state())throw failure
  }
  if(!file)await mkdir(dir,{recursive:true})
  const log=openSync(logFile,'w')
  // Detached so the session outlives this command; it removes its record when it exits.
  spawn(process.execPath,[fileURLToPath(import.meta.url),'serve',...rest],{cwd:root,detached:true,stdio:['ignore',log,log]}).unref()
  const deadline=Date.now()+900_000
  while(!await state()){
    if(Date.now()>deadline)throw Error('Live session did not start in 15 min:\n'+(await readFile(logFile,'utf8')).slice(-3000))
    await new Promise(r=>setTimeout(r,500))
    const log=await readFile(logFile,'utf8')
    if(/Error|throw/.test(log)&&!await state())throw Error('Live session failed:\n'+log.slice(-3000))
  }
  await send('status',{})
}

const parse=text=>{try{return JSON.parse(text)}catch{return text}}
const commands={
  serve,start,
  eval:()=>send('eval',{expression:rest.join(' ')}),
  jump:()=>send('jump',{place:parse(rest[0]),pose:rest[1]&&JSON.parse(rest[1])}),
  key:()=>send('key',{code:rest[0],frames:Number(rest[1])}),
  shot:()=>send('shot',{name:rest[0]}),
  run:()=>send('run',{file:rest[0],args:rest.slice(1)}),
  settle:()=>send('settle',{}),
  size:()=>{
    const [width,height]=(rest[0]??'').split('x').map(Number)
    if(!(width>0&&height>0))throw Error('Give a size such as 1280x720')
    return send('size',{width,height})
  },
  errors:()=>send('errors',{}),
  reload:()=>send('reload',{}),
  status:()=>send('status',{}),
  // Waits for Chrome to close, so the next start does not find the old session.
  stop:async()=>{
    await send('stop',{})
    const deadline=Date.now()+15_000
    while(await state()){
      if(Date.now()>deadline)throw Error('Session did not close in 15 s. Stop its process: kill '+(await state())?.pid)
      await new Promise(r=>setTimeout(r,50))
    }
  },
}
if(!commands[command]){console.error('Commands: '+Object.keys(commands).filter(c=>c!=='serve').join(', '));process.exit(2)}
try{await commands[command]()}catch(e){console.error(e.message);process.exit(1)}
