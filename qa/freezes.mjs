// Drives and walks fixed routes in one session, then names what filled each
// long frame. Frame gaps on this machine only compare within one run.
// --tour N adds N seeded trips of 1 to 2.5 km between random streets anywhere in the city.
// --nodraw skips the draw calls themselves, so software rendering does not
// hide the page's own work. Uploads and shader links still happen.
//   node qa/freezes.mjs [out.json] [--rate 1|4] [--phone] [--routes avenue,blocks,walk,centre] [--file html] [--direct] [--trace] [--profile]
// --direct opens the game as a player does and starts with the drive away from
// the opening place, while traffic and people still load.
// --trace adds CPU samples per long gap; build with ZP_PROFILE=1 for readable names.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {withBrowser,openGame,freshStandalone} from './harness.mjs'
import {installProbe,drive} from './freezeProbe.mjs'
import {hotspots,longGaps} from './freezeTrace.mjs'

const args=process.argv.slice(2)
const option=name=>{const i=args.indexOf('--'+name);return i<0?undefined:args[i+1]}
const out=args[0]?.startsWith('--')?undefined:args[0]
const rate=Number(option('rate')??1),phone=args.includes('--phone'),trace=args.includes('--trace'),profile=args.includes('--profile'),direct=args.includes('--direct')
const file=option('file')??await freshStandalone()
const limit=Number(option('limit')??(rate>1?100:50))

const city=JSON.parse(await readFile(new URL('../data/city.json',import.meta.url)))
const carriageways=new Set(['primary','secondary','tertiary','residential','unclassified','primary_link','secondary_link','tertiary_link'])
const node=([x,z])=>Math.round(x*10)+','+Math.round(z*10)
const graph=new Map()
for(const road of city.roads)if(carriageways.has(road.type))for(let i=1;i<road.p.length;i++){
  const [a,b]=[road.p[i-1],road.p[i]],length=Math.hypot(a[0]-b[0],a[1]-b[1])
  for(const [from,to] of [[a,b],[b,a]]){
    const k=node(from)
    if(!graph.has(k))graph.set(k,{p:from,next:[]})
    graph.get(k).next.push([node(to),length])
  }
}
const nearest=([x,z])=>[...graph].reduce((best,[k,{p}])=>{
  const d=Math.hypot(p[0]-x,p[1]-z)
  return d<best[1]?[k,d]:best
},['',Infinity])[0]
// Shortest way along mapped carriageways, whatever their direction.
function leg(from,to){
  const cost=new Map([[from,0]]),back=new Map(),open=new Set([from])
  while(open.size){
    let at,best=Infinity
    for(const k of open)if(cost.get(k)<best){best=cost.get(k);at=k}
    open.delete(at)
    if(at===to)break
    for(const [k,length] of graph.get(at).next)if(best+length<(cost.get(k)??Infinity)){
      cost.set(k,best+length);back.set(k,at);open.add(k)
    }
  }
  assert.ok(back.has(to),'No street between '+from+' and '+to)
  const path=[to]
  while(path[0]!==from)path.unshift(back.get(path[0]))
  return path.map(k=>graph.get(k).p)
}
const through=stops=>{
  const nodes=stops.map(nearest)
  return nodes.slice(1).flatMap((to,i)=>leg(nodes[i],to).slice(i?1:0))
}
const seconds=Number(option('seconds')??24)
const routes={
  avenue:{points:through([[94,-457],[505,-119],[1406,556]]),speed:20,mode:'drive'},
  blocks:{points:through([[-155,-232],[36,-166],[-68,-638],[141,-1100],[479,734]]),speed:12,mode:'drive'},
  walk:{points:through([[466,-101],[371,14],[505,-124]]),speed:5,mode:'walk'},
  centre:{points:through([[1406,556],[1842,491],[1751,866],[2224,1222]]),speed:16,mode:'drive'},
  again:{points:through([[94,-457],[505,-119],[1406,556]]),speed:20,mode:'drive'}
}
const tour=Number(option('tour')??0)
if(tour){
  let seed=Number(option('seed')??1)
  const random=()=>{seed=Math.imul(seed^seed>>>15,1|seed)+0x6D2B79F5|0;return ((seed^seed>>>14)>>>0)/4294967296}
  const nodes=[...graph.values()].map(n=>n.p)
  for(let n=1;n<=tour;){
    const a=nodes[Math.floor(random()*nodes.length)],near=nodes.filter(b=>{const d=Math.hypot(a[0]-b[0],a[1]-b[1]);return d>1000&&d<2500})
    if(!near.length)continue
    // A garage row may have no way out along mapped carriageways.
    try{routes['tour'+n]={points:through([a,near[Math.floor(random()*near.length)]]),speed:18,mode:'drive'};n++}catch(error){if(!/No street/.test(error.message))throw error}
  }
}
const chosen=option('routes')?.split(',')??(tour?Object.keys(routes).filter(n=>n.startsWith('tour')):['avenue','blocks','walk','centre','again'])
if(direct&&!chosen.includes('start'))chosen.unshift('start')
for(const name of chosen)assert.ok(routes[name]||direct&&name==='start','Unknown route '+name+'. Known: '+Object.keys(routes).join(', '))

const skipDraws=()=>{
  for(const name of ['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced','blitFramebuffer'])WebGL2RenderingContext.prototype[name]=()=>{}
  const get=WebGL2RenderingContext.prototype.getExtension
  WebGL2RenderingContext.prototype.getExtension=function(name){
    const found=get.call(this,name)
    if(name==='WEBGL_multi_draw'&&found)for(const k of ['multiDrawArraysWEBGL','multiDrawElementsWEBGL','multiDrawArraysInstancedWEBGL','multiDrawElementsInstancedWEBGL'])found[k]=()=>{}
    return found
  }
}
const viewport=phone?{width:390,height:844}:{width:1280,height:800}
const report={file,rate,phone,direct,viewport,trace,routes:{}}
await withBrowser(async browser=>{
  let cdp
  const {page,errors}=await openGame(browser,{file,query:direct?'benchmark=qa':'benchmark=qa&menu',viewport,offline:true,frames:direct?2:false,
    ...(phone?{isMobile:true,hasTouch:true,deviceScaleFactor:3}:{deviceScaleFactor:1}),init:args.includes('--nodraw')?[skipDraws,installProbe]:installProbe,
    setup:async page=>{
      page.setDefaultTimeout(240_000)
      cdp=await page.context().newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate',{rate})
    }})
  if(direct){
    const at=await page.evaluate(()=>[sim.player.x,sim.player.z])
    routes.start={points:[at,...through([at,[505,-119],[1406,556]])],speed:16,mode:'drive',stay:true}
  }else await page.locator('#playCity').click()
  report.gpu=await page.evaluate(()=>{
    const gl=sim.renderer.getContext()
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  })
  console.log(report.gpu+' · CPU x'+rate+(phone?' · phone':''))
  for(const name of chosen){
    if(trace)await browser.startTracing(page,{categories:['devtools.timeline','blink.user_timing','v8','disabled-by-default-v8.gc','disabled-by-default-v8.cpu_profiler','gpu','toplevel']})
    if(profile){await cdp.send('Profiler.enable');await cdp.send('Profiler.start')}
    const run=await page.evaluate(drive,{...routes[name],seconds})
    if(profile){
      const spots=hotspots((await cdp.send('Profiler.stop')).profile)
      console.log(name+' own ms: '+spots.self.join(', ')+'\n'+name+' total ms: '+spots.total.join(', '))
    }
    const events=trace?JSON.parse((await browser.stopTracing()).toString()).traceEvents:undefined
    const gaps=run.frames.map(f=>f.gap).sort((a,b)=>a-b),rank=q=>gaps[Math.ceil(q*gaps.length)-1]
    const long=longGaps(run,limit,events)
    const row={frames:gaps.length,p50:rank(.5),p95:rank(.95),p99:rank(.99),peak:rank(1),
      over33:gaps.filter(g=>g>33.4).length,over50:gaps.filter(g=>g>50).length,over100:gaps.filter(g=>g>100).length,
      programs:run.programs,births:run.births,skips:run.skips,metres:run.metres,queue:run.queue,pages:run.pages,scale:run.scale,reduced:run.reduced,worker:run.worker,size:run.size,long}
    report.routes[name]=row
    console.log(name.padEnd(7),['p50','p95','p99','peak'].map(k=>k+' '+row[k].toFixed(1)).join('  '),
      ` >33: ${row.over33}  >50: ${row.over50}  >100: ${row.over100}  frames ${row.frames}  programs ${row.programs.join('→')} (new ${row.births.length}, rebuilt ${row.births.filter(b=>b.rebuilt).length})  pages ${row.pages}  skipped ${row.skips.draws} in ${row.skips.frames} frames, longest ${row.skips.longest}`)
    for(const gap of [...long].sort((a,b)=>b.gap-a.gap).slice(0,Number(option('top')??6)))
      console.log(`  ${(gap.at/1000).toFixed(2)}s  ${gap.gap.toFixed(0)} ms (work ${gap.work.toFixed(0)})  ${gap.causes.join(', ')}${gap.samples?'\n      '+gap.samples.join(', '):''}`)
  }
  assert.deepEqual(errors,[])
},{throttle:true,args:['--enable-precise-memory-info']})
if(out)await writeFile(out,JSON.stringify(report,null,1))
