import {withBrowser,openGame} from './harness.mjs'
import {resolve} from 'node:path'

// Main-thread cost of a cold start: `ZP_PROFILE=1 node build.mjs && node qa/bootTasks.mjs [file] [query]`.
// The default query is empty: the title is open, as for a player. With `qa` the
// city starts without it. Prints long tasks up to the third frame and the inclusive time of each game
// function from a CPU profile. Shader compilation (getProgramParameter,
// getUniforms) is SwiftShader's own cost on a machine without a GPU, so it is
// reported separately and says nothing about a real one.
const file=resolve(process.argv[2]??'dist/Zaporizhzhia-profile.html'),query=process.argv[3]??''
await withBrowser(async browser=>{
  let client
  const {page,errors}=await openGame(browser,{file,query,viewport:{width:640,height:400},timeout:600_000,frames:query.includes('qa')?2:false,
    init:()=>{
      window.tasks=[]
      new PerformanceObserver(list=>{for(const e of list.getEntries())window.tasks.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({type:'longtask',buffered:true})
    },
    setup:async page=>{
      client=await page.context().newCDPSession(page)
      await client.send('Profiler.enable')
      await client.send('Profiler.setSamplingInterval',{interval:1000})
      await client.send('Profiler.start')
    }})
  if(!query.includes('qa'))await page.locator('#loading').waitFor({state:'detached',timeout:600_000})
  const {profile}=await client.send('Profiler.stop')
  const tasks=await page.evaluate(()=>window.tasks)
  const nodes=new Map(profile.nodes.map(n=>[n.id,n])),parent=new Map()
  for(const n of profile.nodes)for(const c of n.children??[])parent.set(c,n.id)
  const self=new Map()
  profile.samples.forEach((id,i)=>self.set(id,(self.get(id)??0)+profile.timeDeltas[i]/1000))
  const total=new Map(),own=new Map()
  for(const [id,ms] of self){
    const {functionName:name}=nodes.get(id).callFrame
    own.set(name,(own.get(name)??0)+ms)
    const seen=new Set()
    for(let n=id;n!==undefined;n=parent.get(n)){
      const f=nodes.get(n).callFrame.functionName||'(anonymous)'
      if(!seen.has(f)){seen.add(f);total.set(f,(total.get(f)??0)+ms)}
    }
  }
  const top=(map,n)=>[...map].filter(([k,v])=>v>=15&&!/^\((root|program|idle)/.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>k+' '+Math.round(v)).join('\n  ')
  const long=tasks.filter(t=>t[1]>=50)
  console.log('Long tasks [start, ms]:',JSON.stringify(long),'total',long.reduce((n,t)=>n+t[1],0))
  console.log('Inclusive ms:\n  '+top(total,250))
  console.log('Self ms:\n  '+top(own,40))
  console.log('errors',errors)
})
