// Local servers for Chrome checks, each on a free port so parallel worktrees
// never collide on 4390, 5193 or 8787.
//   import {devServer,previewServer,relayServer,relayInit} from './servers.mjs'
//   const dev=await devServer()                   // dev.url, e.g. http://127.0.0.1:53121
//   const relay=await relayServer({origins:[dev.url]})
//   ...openGame(browser,{base:dev.url,init:relayInit(relay.port)})...
//   await relay.stop();await dev.stop()
import {execFileSync,spawn} from 'node:child_process'
import {staleBuild} from './harness.mjs'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const vite=join(root,'node_modules/.bin/vite')
// The game and qa scripts address the local relay by this origin; relayInit rewrites it.
export const defaultRelay='ws://127.0.0.1:8787'

export async function freePort(){
  const server=createServer().listen(0,'127.0.0.1')
  await once(server,'listening')
  const {port}=server.address()
  await new Promise(r=>server.close(r))
  return port
}

// Starts a child process and resolves once `ready()` succeeds. The child dies
// with this process; stop() kills its whole group, since npx and vite fork.
async function start(name,command,args,{ready,timeout=120_000,env}){
  const child=spawn(command,args,{cwd:root,detached:true,stdio:['ignore','pipe','pipe'],env:{...process.env,...env}})
  // Unref'd so a script that forgets stop() still exits; the exit hook below then kills the server.
  child.unref();child.stdout.unref();child.stderr.unref()
  let output=''
  const keep=chunk=>{output=(output+chunk).slice(-4000)}
  child.stdout.on('data',keep)
  child.stderr.on('data',keep)
  const stop=async()=>{
    if(child.exitCode!==null||child.signalCode)return
    try{process.kill(-child.pid,'SIGTERM')}catch{}
    await Promise.race([once(child,'exit'),new Promise(r=>setTimeout(r,5000))])
    try{process.kill(-child.pid,'SIGKILL')}catch{}
  }
  const cleanup=()=>{try{process.kill(-child.pid,'SIGKILL')}catch{}}
  process.once('exit',cleanup)
  const deadline=Date.now()+timeout
  while(true){
    if(child.exitCode!==null)throw Error(`${name} exited ${child.exitCode}:\n${output}`)
    if(await ready().catch(()=>false))break
    if(Date.now()>deadline){await stop();throw Error(`${name} not ready in ${timeout} ms:\n${output}`)}
    await new Promise(r=>setTimeout(r,250))
  }
  return {stop:async()=>{process.off('exit',cleanup);await stop()},log:()=>output}
}

const answers=url=>fetch(url).then(r=>r.status<500)

// Vite dev server: serves src/ modules directly, so edits need no rebuild.
export async function devServer({port}={}){
  port??=await freePort()
  const url=`http://127.0.0.1:${port}`
  const server=await start('vite dev',vite,['--host','127.0.0.1','--port',String(port),'--strictPort'],{ready:()=>answers(url+'/zp/')})
  return {...server,port,url,game:url+'/zp/'}
}

// Vite preview of dist/ (the web build from `pnpm build`), as players load it.
export async function previewServer({port}={}){
  // vite build takes a few seconds; a stale dist/ would serve old code. ZP_NO_REBUILD=1 serves it as is.
  if(process.env.ZP_NO_REBUILD!=='1'&&await staleBuild(join(root,'dist/index.html'))){
    console.error('qa/servers: dist/index.html is older than sources, running vite build')
    execFileSync(vite,['build','--logLevel','warn'],{cwd:root,stdio:['ignore','ignore','inherit']})
  }
  port??=await freePort()
  const url=`http://127.0.0.1:${port}`
  const server=await start('vite preview',vite,['preview','--host','127.0.0.1','--port',String(port),'--strictPort'],{ready:()=>answers(url+'/zp/')})
  return {...server,port,url,game:url+'/zp/'}
}

// Local city relay (relay/wrangler.toml). `origins` lists the page origins
// allowed to connect, normally the dev or preview server started above.
export async function relayServer({port,origins=[]}={}){
  port??=await freePort()
  const allowed=[...new Set(origins.flatMap(o=>{
    const url=new URL(o)
    return [url.origin,url.origin.replace('127.0.0.1','localhost')]
  }))]
  const args=['wrangler@4.59.2','dev','--local','--config','relay/wrangler.toml','--ip','127.0.0.1','--port',String(port),'--persist-to',join(root,'dist/.wrangler-qa')]
  if(allowed.length)args.push('--var','ORIGINS:'+allowed.join(','))
  const server=await start('wrangler relay','npx',args,{ready:()=>answers(`http://127.0.0.1:${port}/`)})
  return {...server,port,url:`ws://127.0.0.1:${port}`}
}

// Init script that points the game's fixed relay origin at `port`. Pass it as
// openGame/loadGame `init`; the last socket to the relay is window.citySocket.
export function relayInit(port){
  return {script:({from,port})=>{
    // Players here chat and speak at once: qa/playerTerms.mjs checks the question before it.
    try{localStorage.setItem('zp-terms','1')}catch{/* A page without storage. */}
    const Native=window.WebSocket
    window.WebSocket=class extends Native{
      constructor(address,...args){
        const url=new URL(address,location.href)
        const city=url.origin===from
        if(city)url.port=port
        super(url,...args)
        if(city)window.citySocket=this
      }
    }
    // The spawn and the server list are plain requests to the same relay.
    const http=from.replace(/^ws/,'http'),native=window.fetch
    window.fetch=(input,init)=>{
      const url=input instanceof Request?undefined:new URL(input,location.href)
      if(url?.origin!==http)return native(input,init)
      url.port=port
      return native(url,init)
    }
  },arg:{from:defaultRelay,port:String(port)}}
}

const given=url=>({url,game:new URL('/zp/',url).href,stop:async()=>{}})

// A script's optional URL argument names a server that already runs; without
// it the script starts its own `kind` ('dev' or 'preview') on a free port.
export function serverFor(url,kind){
  if(url)return given(url)
  return kind==='dev'?devServer():previewServer()
}

// Dev server plus relay for multiplayer checks. With a URL argument both are
// taken as already running, the relay on ZP_QA_RELAY_PORT or 8787.
export async function cityServers(url){
  if(url){
    const port=Number(process.env.ZP_QA_RELAY_PORT||8787)
    return {dev:given(url),relay:{port,url:'ws://127.0.0.1:'+port},stop:async()=>{}}
  }
  const dev=await devServer()
  const relay=await relayServer({origins:[dev.url]}).catch(async e=>{await dev.stop();throw e})
  return {dev,relay,stop:async()=>{await relay.stop();await dev.stop()}}
}
