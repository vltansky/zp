// A warm game session: Chrome and the game stay loaded between commands, so a
// probe takes a second instead of a fresh 10-20 s start.
//   node qa/live.mjs start [--hash id] [--query qa&reference] [--base url] [--size 1280x720]
//   node qa/live.mjs eval 'sim.player.x'          JSON result of a page expression
//   node qa/live.mjs jump <place id> ['{"yaw":1}']  jump, then settle
//   node qa/live.mjs shot [name]                  screenshot to dist/qa/live/<name>.png
//   node qa/live.mjs run probe.mjs [args...]      default export ({page,evaluate,settle,jumpTo,shot},...args)
//   node qa/live.mjs settle | errors | reload | status | stop
// reload rebuilds the standalone when sources changed. Every reply says
// whether the loaded build is older than the sources (stale:true).
import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {openSync} from 'node:fs'
import {mkdir,readFile,rm,writeFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {launch,openGame,loadGame,settle,jumpTo,shot,staleBuild,standalone,hashStandalone} from './harness.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const dir=join(root,'dist/qa')
const stateFile=join(dir,'live.json')
const logFile=join(dir,'live.log')
const [command='status',...rest]=process.argv.slice(2)
const option=(name,fallback)=>{const i=rest.indexOf('--'+name);return i<0?fallback:rest[i+1]}

async function serve(){
  const token=randomBytes(16).toString('hex')
  const base=option('base')
  const [width,height]=option('size','1280x720').split('x').map(Number)
  const load={base,query:option('query','qa&reference'),hash:option('hash'),idle:true,timeout:300_000}
  const browser=await launch()
  const {page,errors}=await openGame(browser,{...load,viewport:{width,height},console:true,maxLength:500})
  let build=base?undefined:await hashStandalone()
  const stale=async()=>!base&&await staleBuild(build.path)
  const evaluate=(fn,arg)=>page.evaluate(fn,arg)
  const handlers={
    eval:async({expression})=>({value:await page.evaluate(expression)}),
    settle:async()=>{await settle(page);return {}},
    jump:async({place,pose})=>{await jumpTo(page,place,pose);return {pose:await page.evaluate(()=>{const p=sim.player;return {x:p.x,y:p.y,z:p.z,yaw:p.yaw}})}},
    shot:async({name='live'})=>({path:await shot(page,join(dir,'live'),name)}),
    errors:async()=>({errors:errors.splice(0)}),
    reload:async()=>{
      await loadGame(page,load)
      if(!base)build=await hashStandalone()
      return {sha256:build?.sha256}
    },
    // Imported fresh on every call, so an edited probe runs without restarting Chrome.
    run:async({file,args=[]})=>{
      const module=await import(pathToFileURL(resolve(file)).href+'?t='+Date.now())
      return {value:await module.default({page,evaluate,settle:o=>settle(page,o),jumpTo:(p,pose,o)=>jumpTo(page,p,pose,o),shot:name=>shot(page,join(dir,'live'),name)},...args)}
    },
    status:async()=>({url:page.url(),sha256:build?.sha256,frames:await page.evaluate(()=>sim.stats.frames)}),
    stop:async()=>{setTimeout(async()=>{await browser.close();await rm(stateFile,{force:true});process.exit(0)},50);return {stopped:true}},
  }
  const server=createServer(async(req,res)=>{
    let body=''
    for await(const chunk of req)body+=chunk
    const reply=(status,data)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(data))}
    if(req.headers['x-live-token']!==token)return reply(403,{error:'bad token'})
    const name=req.url.slice(1)
    if(!handlers[name])return reply(404,{error:'unknown command '+name})
    try{reply(200,{...await handlers[name](JSON.parse(body||'{}')),stale:await stale(),errorCount:errors.length})}
    catch(e){reply(500,{error:String(e.stack??e).slice(0,4000),stale:await stale()})}
  }).listen(0,'127.0.0.1')
  await new Promise(r=>server.once('listening',r))
  await writeFile(stateFile,JSON.stringify({port:server.address().port,token,pid:process.pid,base:base??standalone,sha256:build?.sha256}))
  browser.on('disconnected',async()=>{await rm(stateFile,{force:true});process.exit(1)})
}

async function state(){
  return JSON.parse(await readFile(stateFile,'utf8').catch(()=>'null'))
}

async function send(name,payload){
  const s=await state()
  if(!s)throw Error('No live session. Start one: node qa/live.mjs start [--hash place]')
  const res=await fetch(`http://127.0.0.1:${s.port}/${name}`,{method:'POST',headers:{'x-live-token':s.token},body:JSON.stringify(payload)}).catch(()=>undefined)
  if(!res){await rm(stateFile,{force:true});throw Error('Live session is gone (see dist/qa/live.log). Start it again.')}
  const data=await res.json()
  console.log(JSON.stringify(data,null,1))
  if(data.stale)console.error('Build is older than sources: node qa/live.mjs reload')
  if(!res.ok)process.exitCode=1
}

async function start(){
  if(await state()){
    const alive=await send('status',{}).then(()=>true,()=>false)
    if(alive)return console.error('Already running; stop it first to change options.')
  }
  await mkdir(dir,{recursive:true})
  const log=openSync(logFile,'w')
  // Detached so the session outlives this command; it removes live.json when it exits.
  spawn(process.execPath,[fileURLToPath(import.meta.url),'serve',...rest],{cwd:root,detached:true,stdio:['ignore',log,log]}).unref()
  const deadline=Date.now()+300_000
  while(!await state()){
    if(Date.now()>deadline)throw Error('Live session did not start in 5 min:\n'+(await readFile(logFile,'utf8')).slice(-3000))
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
  shot:()=>send('shot',{name:rest[0]}),
  run:()=>send('run',{file:rest[0],args:rest.slice(1)}),
  settle:()=>send('settle',{}),
  errors:()=>send('errors',{}),
  reload:()=>send('reload',{}),
  status:()=>send('status',{}),
  stop:()=>send('stop',{}),
}
if(!commands[command]){console.error('Commands: '+Object.keys(commands).filter(c=>c!=='serve').join(', '));process.exit(2)}
await commands[command]().catch(e=>{console.error(e.message);process.exit(1)})
