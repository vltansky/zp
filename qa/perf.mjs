// Frame cost evaluator. Opens the built HTML in headless Chrome
// and records draw calls, triangles, scene size, shadow casters and the
// split of CPU time between simulation and renderer.render for fixed poses.
// Software rasterisation makes absolute FPS meaningless; compare runs only.
//   node qa/perf.mjs <label> [--frames 16] [--shots dir] [--only id,id] [--profile id] [--retina] [--check] [--gpu-sync] [--fair] [--spots fair]
import {launch,settle,loadGame,rendererInfo} from './harness.mjs'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const args=process.argv.slice(2)
const label=args[0]&&!args[0].startsWith('--')?args[0]:'run'
const opt=name=>{const i=args.indexOf('--'+name);return i<0?undefined:args[i+1]}
const retina=args.includes('--retina')
const check=args.includes('--check')
const gpuSync=args.includes('--gpu-sync')
const frames=Number(opt('frames')??(retina?60:16))
const out=opt('out')??'dist/qa/perf'
const shots=opt('shots')
const only=opt('only')?.split(',')
const profile=opt('profile')
const diag=args.includes('--diag')
// --frozen opens ?qa&reference: traffic and people stay at their seeded spots,
// so screenshots of two builds can be compared pixel for pixel.
const frozen=args.includes('--frozen'),taa=args.includes('--taa')
const html=opt('html')??new URL('../dist/Zaporizhzhia.html',import.meta.url).pathname
const retinaViews=[
  {id:'april-med',place:'april',quality:1,note:'12 April Street opening view (med)'},
  {id:'april-high',place:'april',quality:2,note:'12 April Street opening view (high)'},
  {id:'maySquare-med',x:1406,z:556,yaw:-.36,pitch:.05,fov:60,quality:1,note:'Mayakovsky square and the Fountain of Life (med)'},
  {id:'maySquare-high',x:1406,z:556,yaw:-.36,pitch:.05,fov:60,quality:2,note:'Mayakovsky square and the Fountain of Life (high)'},
  {id:'busStop-high',x:101.476375,z:-448.955029,yaw:2.266926,pitch:.14,fov:54,quality:2,note:'Sobornyi bus stop, kiosks and traffic (high)'},
  {id:'damba-high',place:'damba',quality:2,note:'Damba (high)'},
  {id:'drive-med',place:'april',quality:1,drive:true,step:1.5,note:'Drive along Sobornyi from april (med)'},
  {id:'drive-high',place:'april',quality:2,drive:true,step:1.5,note:'Drive along Sobornyi from april (high)'},
]
// City Day fair on the embankment. --spots fair looks at the same spots on an
// ordinary day, --fair opens the fair there.
const fair=args.includes('--fair')
const fairViews=[
  {id:'fair-stalls',x:-650,z:1400.5,yaw:.3,pitch:-.08,fov:60,quality:1,note:'Fair stalls'},
  {id:'fair-walk',x:-676,z:1383,yaw:2.12,pitch:.02,fov:60,quality:1,note:'Fair, along the road (med)'},
  {id:'fair-walk-high',x:-676,z:1383,yaw:2.12,pitch:.02,fov:60,quality:2,note:'Fair, along the road (high)'},
  {id:'fair-stage',x:-601,z:1437,yaw:-2.67,pitch:.06,fov:55,quality:1,note:'Crowd at the fair stage'},
  {id:'fair-grill',x:-741.5,z:1345.5,yaw:-2.3,pitch:-.2,fov:50,quality:1,note:'Grill smoke and the cafe'}]
const views=(fair||opt('spots')==='fair'?fairViews:retina?retinaViews:[
  ...(args.includes('--skyline')?[
    {id:'dam',x:3307.929,z:2099.18,yaw:-.95,pitch:.061,fov:21,note:'Damba looking uphill'},
    {id:'shoreWest',x:-1080,z:914,yaw:.82,pitch:.18,fov:36,note:'12 April Street 78 from the waterfront'},
    {id:'riverTowers',x:-1330,z:1861.75,yaw:.33008325102322467,pitch:.043452433747410764,fov:10,note:'River towers from Khortytsia'}
  ]:[]),
  {id:'sobornyi',x:2448,z:1407,yaw:-.15,pitch:.17,fov:65,note:'Sobornyi prospekt overview at the forum'},
  {id:'bulvar',x:465.37879,z:-104.86395,yaw:1.04666,pitch:.07888,fov:58,note:'Shevchenko boulevard'},
  {id:'maySquare',x:1406,z:556,yaw:-.36,pitch:.05,fov:60,note:'Mayakovsky square and the Fountain of Life'},
  {id:'busStop',x:101.476375,z:-448.955029,yaw:2.266926,pitch:.14,fov:54,note:'Sobornyi bus stop, kiosks and traffic'},
  {id:'courtyard',x:-19,z:-162,yaw:1.64,pitch:.175,fov:62,note:'Home courtyard'},
]).filter(v=>!only||only.includes(v.id))
const sha256=createHash('sha256').update(await readFile(html)).digest('hex').slice(0,12)
await mkdir(out,{recursive:true})
if(shots)await mkdir(shots,{recursive:true})
// Use Chrome's default backend for parity with the interactive/offline probes
// on Macs where forcing ANGLE SwiftShader can stall the first frame.
const native=retina||args.includes('--default-gl')||(process.platform==='darwin'&&!args.includes('--swiftshader'))
const backend=native?[]:['--use-angle=swiftshader']
// launch() allows software fallback without forcing Chrome to use it.
const browser=await launch({args:[...backend,'--enable-precise-memory-info']})
const errors=[]
const report={label,...(retina?{retina:true,gpuSync,viewport:{width:1440,height:900,deviceScaleFactor:2}}:{}),taa,sha256,frames,backend:backend.length?"swiftshader":"default",date:new Date().toISOString(),views:[]}
try{
  const page=await browser.newPage(retina?{deviceScaleFactor:2,viewport:{width:1440,height:900}}:{deviceScaleFactor:1,viewport:{width:1280,height:800}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  // Time every animation callback (the game has a single rAF loop).
  // In non-retina mode (or with --gpu-sync), a 1 px readPixels waits for the
  // GPU process to separate main-thread JS from SwiftShader rasterisation.
  // In --retina mode without --gpu-sync, skip readPixels so macOS ANGLE Metal
  // does not stall the GPU pipeline and halve real rAF pacing.
  await page.addInitScript(syncGpu=>{
    // Save raw rAF before wrapping so frame-waiting loops never double-wrap rAF.
    const raf=window.requestAnimationFrame.bind(window)
    window.__rawRaf=raf
    const perf=window.__perf={rows:[],acc:0,sacc:0,ext:{calls:0,tris:0},first:null,on:false}
    const px=new Uint8Array(4)
    window.requestAnimationFrame=f=>raf(t=>{
      const a=performance.now()
      perf.acc=perf.sacc=0;perf.ext={calls:0,tris:0}
      try{
        f(t)
        // Read before Chrome discards the canvas at the end of this frame.
        if(perf.capture&&window.sim){
          perf.capture(sim.renderer.domElement.toDataURL())
          perf.capture=null
        }
      }finally{
        const b=performance.now()
        if(!perf.first&&window.sim)perf.first={start:Math.round(a),ms:Math.round(b-a)}
        if(perf.on){
          let gpu=0,ts=a
          if(syncGpu){
            const gl=sim.renderer.getContext()
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
            // Timestamp completed frames so a stalled readback is counted
            // in its own frame, including the last one in a short sample.
            ts=performance.now();gpu=ts-b
          }
          const info=sim.renderer.info.render
          perf.rows.push({ts,cb:b-a,render:perf.acc,shadow:perf.sacc,gpu,calls:info.calls+perf.ext.calls,tris:info.triangles+perf.ext.tris})
        }
      }
    })
  },!retina||gpuSync)
  const t0=Date.now()
  page.setDefaultNavigationTimeout(300000)
  await loadGame(page,{file:html,query:(frozen?'qa&reference':'qa')+(taa?'&taa':'')+(fair?'&fair':''),frames:false,waitUntil:'load'})
  const loaded=Date.now()-t0
  // A loaded host can take minutes to compile the first frame; page errors
  // are printed so a crash is not mistaken for slowness.
  await page.waitForFunction(()=>window.sim?.stats.frames>=1,undefined,{timeout:900000,polling:200})
    .catch(e=>{console.log('ERRORS',errors.slice(0,5));throw e})
  report.device=await rendererInfo(page)
  // Software GL draws a frame every few seconds, so drain streaming
  // synchronously instead of waiting for the 1.2 ms per-frame budget.
  report.startup=await page.evaluate(loaded=>{const a=performance.now();sim.district.load(Infinity);return {loadEventMs:loaded,firstFrameStartMs:__perf.first.start,firstFrameMs:__perf.first.ms,drainMs:Math.round(performance.now()-a)}},loaded)
  // Wrap the renderer after boot so per-frame render and shadow cost are split.
  await page.evaluate(()=>{
    const r=sim.renderer,render=r.render.bind(r),shadow=r.shadowMap.render.bind(r.shadowMap)
    const P=window.__perf
    let depth=0
    // Probe cube faces render before optics() resets renderer.info, so keep
    // our own per-pass counts: main/post, shadow, cube probe.
    P.pass={}
    const add=(k,a,c,t)=>{const q=P.pass[k]??={n:0,ms:0,calls:0,tris:0};q.n++;q.ms+=performance.now()-a;q.calls+=r.info.render.calls-c;q.tris+=r.info.render.triangles-t}
    r.render=(s,c)=>{
      const a=performance.now(),c0=r.info.render.calls,t0=r.info.render.triangles,target=r.getRenderTarget()
      depth++
      try{render(s,c)}finally{
        depth--
        if(!depth){
          P.acc+=performance.now()-a
          // optics() resets info right before the main pass.
          const reset=r.info.render.calls<c0
          add(target?.isWebGLCubeRenderTarget?'cube':c.isOrthographicCamera?'post':'main',a,reset?0:c0,reset?0:t0)
        }
      }
    }
    // Shadow passes drawn before optics() resets renderer.info are added back
    // to the frame totals so counts stay comparable with in-render shadows.
    r.shadowMap.render=(...x)=>{
      const a=performance.now(),c0=r.info.render.calls,t0=r.info.render.triangles
      try{shadow(...x)}finally{
        P.sacc+=performance.now()-a;add('shadow',a,c0,t0)
        if(!depth){P.acc+=performance.now()-a;P.ext.calls+=r.info.render.calls-c0;P.ext.tris+=r.info.render.triangles-t0}
      }
    }
  })
  const cdp=await page.context().newCDPSession(page)
  for(const v of views){
    await page.evaluate(([v,isRetina])=>{
      const {player,sky,world,city,jump}=sim
      sky.hour=14;sky.weather='Clear';sky.quality=v.quality??1;sky.set()
      if(isRetina)sim.resize?.()
      if(v.place){
        const pl=city.places.find(p=>p.id===v.place)
        if(!pl)throw Error('Unknown place: '+v.place)
        jump(pl)
      }else{
        const {x,z,yaw,pitch,fov}=v
        const pl=city.places.reduce((a,b)=>Math.hypot(a.p[0]-x,a.p[1]-z)<Math.hypot(b.p[0]-x,b.p[1]-z)?a:b)
        jump({...pl,p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]},{yaw,pitch,fov})
        Object.assign(player,{x,z,yaw,pitch,y:world.ground(x,z)})
      }
      document.body.classList.add('clean')
      sim.district.update(player.x,player.z,player.yaw,sky.quality);sim.district.load(Infinity)
    },[v,retina])
    // A courtyard can refresh three fixed probes before the six street faces.
    await settle(page,{frames:5,glazing:true,timeout:600000})
    if(profile===v.id)await cdp.send('Profiler.enable'),await cdp.send('Profiler.setSamplingInterval',{interval:200}),await cdp.send('Profiler.start')
    let sample=await page.evaluate(async ({n,drive,step})=>{
      const P=window.__perf
      P.rows=[];P.pass={};P.on=true
      if(drive){
        const yaw=sim.player.yaw,fx=Math.sin(yaw),fz=-Math.cos(yaw)
        for(let i=0;i<n;i++){
          sim.player.x+=fx*step
          sim.player.z+=fz*step
          sim.player.y=sim.world.ground(sim.player.x,sim.player.z)
          await new Promise(r=>window.__rawRaf(r))
        }
      }else{
        while(P.rows.length<n)await new Promise(r=>window.__rawRaf(r))
      }
      P.on=false
      const k=P.rows.length||1,passes={}
      for(const [name,q] of Object.entries(P.pass))passes[name]={perFrame:+(q.n/k).toFixed(2),ms:+(q.ms/k).toFixed(2),calls:Math.round(q.calls/k),tris:Math.round(q.tris/k)}
      return {rows:drive?P.rows:P.rows.slice(0,n),passes}
    },{n:frames,drive:!!v.drive,step:v.step??1.5})
    let cpuProfile
    if(profile===v.id)({profile:cpuProfile}=await cdp.send('Profiler.stop'))
    // Steady frames reuse cached static shadows. Walking 6 m redraws the
    // near sun cache and crossing a 24 m cell the far cascade, so force each
    // once and keep its pass cost apart from the steady frame.
    const refresh=retina?undefined:await page.evaluate(async()=>{
      const P=window.__perf,sky=sim.sky,sun=sky.sun
      const far=sim.district.scene.children.find(o=>o.isDirectionalLight&&o!==sun&&!o.shadow.autoUpdate)
      const once=async arm=>{
        P.pass={}
        if(!arm())return null
        const f=sim.stats.frames
        while(sim.stats.frames<=f)await new Promise(r=>setTimeout(r,50))
        const q=P.pass.shadow??{calls:0,tris:0}
        return {calls:q.calls,tris:q.tris}
      }
      return {
        near:await once(()=>{if(!sun.castShadow)return false;sky.shadowCache.dirty=true;sun.shadow.needsUpdate=true;return true}),
        far:await once(()=>{if(!far?.castShadow)return false;far.shadow.needsUpdate=true;return true}),
      }
    })
    const scene=await page.evaluate(()=>{
      const s=sim.district.scene,info=sim.renderer.info
      let meshes=0,visible=0,casters=0,visibleCasters=0,instanced=0,instances=0,materials=new Set(),points=0
      s.traverse(o=>{
        if(!o.isMesh&&!o.isLine&&!o.isPoints)return
        meshes++
        let on=true
        for(let p=o;p;p=p.parent)if(!p.visible){on=false;break}
        if(on)visible++
        if(o.castShadow){casters++;if(on)visibleCasters++}
        if(o.isInstancedMesh){instanced++;instances+=o.count}
        for(const m of [o.material].flat())materials.add(m)
      })
      const shadows=[]
      s.traverse(o=>{if(o.isLight&&o.castShadow)shadows.push({type:o.type,size:o.shadow.mapSize.x,visible:o.visible})})
      const mem=performance.memory
      return {meshes,visible,casters,visibleCasters,instanced,instances,materials:materials.size,programs:info.programs.length,geometries:info.memory.geometries,textures:info.memory.textures,shadows,pixelRatio:sim.renderer.getPixelRatio(),heapMB:mem?+(mem.usedJSHeapSize/1048576).toFixed(1):null,pages:sim.district.pages.size,cars:sim.traffic.cars.length,people:sim.foot.people.length}
    })
    const stat=a=>{if(!a.length)return {avg:0,p95:0};const s=[...a].sort((x,y)=>x-y);return {avg:+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2),p95:+s[Math.min(s.length-1,Math.ceil(.95*s.length)-1)].toFixed(2)}}
    const pct=(a,p)=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y);return +s[Math.min(s.length-1,Math.max(0,Math.ceil(p*s.length)-1))].toFixed(2)}
    const passes=sample.passes
    sample=sample.rows
    const col=k=>stat(sample.map(r=>r[k]))
    const intervals=sample.slice(1).map((r,i)=>r.ts-sample[i].ts)
    const dtAvg=stat(intervals).avg
    const row=retina?{
      id:v.id,note:v.note,quality:v.quality,drive:!!v.drive,
      fps:dtAvg>0?+(1000/dtAvg).toFixed(1):0,
      dtP50:pct(intervals,.5),
      dtP95:pct(intervals,.95),
      dtMax:intervals.length?+Math.max(...intervals).toFixed(2):0,
      cpuAvg:col('cb').avg,
      cpuP95:col('cb').p95,
      ...(gpuSync?{gpuAvg:col('gpu').avg}:{}),
      calls:Math.round(col('calls').avg),
      trisK:+(col('tris').avg/1000).toFixed(1),
      pages:scene.pages,
      geoms:scene.geometries,
      tex:scene.textures,
      heapMB:scene.heapMB,
      pixelRatio:scene.pixelRatio,
      frames:sample.length,
      passes,
    }:{id:v.id,note:v.note,
      calls:Math.round(col('calls').avg),triangles:Math.round(col('tris').avg),
      frame:stat(intervals),intervalsMs:intervals.map(ms=>+ms.toFixed(2)),fps:+(1000/stat(intervals).avg).toFixed(2),
      cpu:col('cb'),update:stat(sample.map(r=>r.cb-r.render)),render:col('render'),shadow:col('shadow'),gpu:col('gpu'),passes,refresh,...scene}
    report.views.push(row)
    console.log(v.id,JSON.stringify(row))
    if(diag){
      // Where do triangles go? Bucket frustum-visible meshes by material and
      // name, separately for the camera and for the sun shadow camera.
      const d=await page.evaluate(()=>{
        const planes=(cam)=>{
          const m=cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse).elements
          const row=i=>[m[i],m[i+4],m[i+8],m[i+12]]
          const [r0,r1,r2,r3]=[0,1,2,3].map(row)
          return [[1,0],[-1,0],[1,1],[-1,1],[1,2],[-1,2]].map(([sg,k])=>{const r=[r0,r1,r2][k];const p=r3.map((v,i)=>v+sg*r[i]);const l=Math.hypot(p[0],p[1],p[2]);return p.map(v=>v/l)})
        }
        const hit=(P,c,r)=>P.every(p=>p[0]*c.x+p[1]*c.y+p[2]*c.z+p[3]>=-r)
        const main=planes(sim.cam),sun=sim.sky.sun
        sun.shadow.camera.updateMatrixWorld();const shadow=planes(sun.shadow.camera)
        const out={main:{},shadow:{}}
        const add=(b,k,t)=>{const q=b[k]??={objects:0,tris:0};q.objects++;q.tris+=t}
        sim.district.scene.traverse(o=>{
          if(!o.isMesh)return
          for(let p=o;p;p=p.parent)if(!p.visible)return
          const g=o.geometry
          if(!g.boundingSphere)g.computeBoundingSphere()
          if(o.isInstancedMesh&&!o.boundingSphere)o.computeBoundingSphere()
          const bs=(o.isInstancedMesh?o.boundingSphere:g.boundingSphere).clone().applyMatrix4(o.matrixWorld)
          const n=(g.index?g.index.count:g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
          let root=o;while(root.parent&&root.parent!==sim.district.scene)root=root.parent
          const page=[...sim.district.pages.values()].find(p=>p.group===root)
          const where=page?'page'+page.lod+'/'+page.group.children.findIndex(c=>{let q=o;while(q&&q.parent!==root)q=q.parent;return q===c}):(root.name||root.type+root.children.length)
          const mat=[o.material].flat()[0]
          const mats=(mat.name||mat.type)+(mat.map?'+map':'')+(mat.alphaTest?'+alpha':'')+(mat.transparent?'+tr':'')
          const per=o.isInstancedMesh?'x'+Math.round(n/Math.max(1,o.count)):''
          const k=(o.isBatchedMesh?'B ':o.isInstancedMesh?'I ':'')+mats+' | '+(o.name||o.parent?.name||'')+' '+g.type+per+' | '+where
          if(!o.frustumCulled||hit(main,bs.center,bs.radius))add(out.main,k,n)
          if(o.castShadow&&(!o.frustumCulled||hit(shadow,bs.center,bs.radius)))add(out.shadow,k,n)
        })
        // Sorted by triangles, then by draw objects: many small buckets cost
        // calls without showing up among the heaviest triangle buckets.
        const top=(b,by='tris')=>Object.entries(b).sort((x,y)=>y[1][by]-x[1][by]).slice(0,35).map(([k,v])=>`${String(Math.round(v.tris)).padStart(8)} ${String(v.objects).padStart(4)}  ${k}`)
        const sum=b=>Object.values(b).reduce((a,v)=>({objects:a.objects+v.objects,tris:a.tris+v.tris}),{objects:0,tris:0})
        return {mainSum:sum(out.main),shadowSum:sum(out.shadow),main:top(out.main),calls:top(out.main,'objects'),shadow:top(out.shadow)}
      })
      const text=`${v.id} main ${JSON.stringify(d.mainSum)}\n${d.main.join('\n')}\nmain by objects\n${d.calls.join('\n')}\nshadow ${JSON.stringify(d.shadowSum)}\n${d.shadow.join('\n')}`
      console.log(text)
      await writeFile(`${out}/${label}-${v.id}.diag.txt`,text)
    }
    if(cpuProfile){
      await writeFile(`${out}/${label}-${v.id}.cpuprofile`,JSON.stringify(cpuProfile))
      const self=new Map(),total=cpuProfile.samples.length
      const byId=new Map(cpuProfile.nodes.map(n=>[n.id,n]))
      const counts=new Map();for(const s of cpuProfile.samples)counts.set(s,(counts.get(s)??0)+1)
      for(const [id,c] of counts){const n=byId.get(id),k=`${n.callFrame.functionName||'(anon)'} ${n.callFrame.url.split('/').pop().slice(0,30)}:${n.callFrame.lineNumber}:${n.callFrame.columnNumber}`;self.set(k,(self.get(k)??0)+c)}
      const top=[...self].sort((a,b)=>b[1]-a[1]).slice(0,40).map(([k,c])=>`${(100*c/total).toFixed(1).padStart(5)}% ${k}`)
      console.log(top.join('\n'))
      await writeFile(`${out}/${label}-${v.id}.top.txt`,top.join('\n'))
    }
    if(shots){
      const png=await page.evaluate(()=>new Promise(resolve=>{__perf.capture=resolve}))
      await writeFile(`${shots}/${v.id}.png`,Buffer.from(png.split(',')[1],'base64'))
    }
  }
}finally{await browser.close()}
report.errors=errors
const outFile=retina?`${out}/${label}-retina.json`:`${out}/${label}.json`
let checkSummary=null
if(retina&&check){
  const views=report.views.map(r=>{
    const dtLimit=r.drive?20:19,cpuLimit=r.drive?14.5:12.5
    const reasons=[]
    if(r.fps<55)reasons.push(`fps ${r.fps} < 55`)
    if(r.dtP95>dtLimit)reasons.push(`dtP95 ${r.dtP95} > ${dtLimit}`)
    if(r.cpuP95>cpuLimit)reasons.push(`cpuP95 ${r.cpuP95} > ${cpuLimit}`)
    return {id:r.id,status:reasons.length?'FAIL':'PASS',details:reasons.join('; ')||'ok'}
  })
  const failed=views.filter(c=>c.status==='FAIL').length
  const passed=views.length-failed
  const ok=failed===0&&errors.length===0
  checkSummary={ok,passed,failed,errors:errors.length,views}
  report.check=checkSummary
}
await writeFile(outFile,JSON.stringify(report,null,2))
if(retina){
  const cols=['id','fps','dtP50','dtP95','dtMax','cpuAvg','cpuP95',...(gpuSync?['gpuAvg']:[]),'calls','trisK','pages','geoms','tex','heapMB']
  const fmt=(r,c)=>r[c]==null?'-':String(r[c])
  const widths=cols.map(c=>Math.max(c.length,...report.views.map(r=>fmt(r,c).length)))
  const line=vals=>vals.map((v,i)=>i===0?v.padEnd(widths[i]):v.padStart(widths[i])).join('  ')
  console.log(`\n${label} (retina 1440x900@2x${gpuSync?', gpu-sync':''}) ${sha256} startup ${JSON.stringify(report.startup)}`)
  console.log(line(cols))
  console.log(widths.map(w=>'-'.repeat(w)).join('  '))
  for(const r of report.views)console.log(line(cols.map(c=>fmt(r,c))))
  if(checkSummary){
    const cCols=['id','status','details']
    const cWidths=cCols.map(c=>Math.max(c.length,...checkSummary.views.map(r=>r[c].length)))
    const cLine=vals=>vals.map((v,i)=>v.padEnd(cWidths[i])).join('  ')
    console.log('\n60 FPS smoothness contract:')
    console.log(cLine(cCols))
    console.log(cWidths.map(w=>'-'.repeat(w)).join('  '))
    for(const r of checkSummary.views)console.log(cLine(cCols.map(c=>r[c])))
    console.log(`\nCHECK ${checkSummary.ok?'PASS':'FAIL'} (${checkSummary.passed}/${checkSummary.views.length} views passed, ${checkSummary.errors} errors)`)
    if(!checkSummary.ok)process.exitCode=1
  }
}else{
  const cols=['id','calls','triangles','geometries','textures','programs','meshes','visibleCasters','nearRefresh','farRefresh','frame','gpu','cpu','update','render','shadow','heapMB']
  for(const r of report.views){r.nearRefresh=r.refresh?.near;r.farRefresh=r.refresh?.far}
  const cell=v=>!v||typeof v!=='object'?String(v):'calls' in v?`${v.calls}/${v.tris}`:`${v.avg}/${v.p95}`
  console.log(`\n${label} ${sha256} startup ${JSON.stringify(report.startup)}`)
  console.log(cols.join('\t'))
  for(const r of report.views)console.log(cols.map(c=>cell(r[c])).join('\t'))
}
if(errors.length)console.log('ERRORS',errors.slice(0,5))
