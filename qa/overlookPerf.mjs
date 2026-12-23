// Measures the M map: how soon it draws, and how evenly it draws while the
// visitor opens it, pans, zooms to the ceiling, turns and rests. Run it on a
// real GPU; SwiftShader numbers only compare with each other.
//   node qa/overlookPerf.mjs [--file build.html] [--out dir] [--place hash] [--mobile] [--night] [--swiftshader] [--uncapped] [--shots]
// --uncapped lifts vsync, so fps shows the real cost of a frame instead of 60.
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {openGame,settle,withBrowser} from './harness.mjs'

const args=process.argv.slice(2)
const option=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback
const out=option('--out','dist/overlook-perf'),mobile=args.includes('--mobile'),shots=args.includes('--shots')
const viewport=mobile?{width:844,height:390}:{width:1440,height:900}
await mkdir(out,{recursive:true})

const report=await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{
    file:option('--file'),hash:option('--place','sobornyi-mac-drive'),query:'qa',viewport,
    ...mobile?{hasTouch:true,isMobile:true,deviceScaleFactor:3}:{deviceScaleFactor:2}
  })
  const report={renderer:await page.evaluate(()=>{
    const gl=sim.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
    return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):''
  }),mobile,phases:{}}
  await settle(page,{timeout:180_000})
  if(args.includes('--night'))await page.evaluate(()=>{sim.sky.hour=22.5;sim.sky.set()})
  await page.evaluate(()=>{
    // Each animation frame: the gap since the previous one, and whether the
    // game drew. A withheld frame is a freeze the visitor sees.
    const probe=window.mapProbe={rows:[],on:false,last:0,frames:0}
    const tick=now=>{
      if(probe.on)probe.rows.push([now-probe.last,sim.stats.frames-probe.frames,sim.stats.draws,sim.stats.triangles,now])
      probe.last=now;probe.frames=sim.stats.frames
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  const phase=async(name,act)=>{
    await page.evaluate(()=>{mapProbe.rows=[];mapProbe.on=true})
    await act()
    const rows=await page.evaluate(()=>{mapProbe.on=false;return mapProbe.rows.slice(1)})
    const gaps=rows.map(r=>r[0]).sort((a,b)=>a-b),at=q=>+(gaps[Math.min(gaps.length-1,Math.floor(gaps.length*q))]??0).toFixed(1)
    let still=0,freeze=0,held=0
    for(const r of rows){still+=r[0];if(r[1]){freeze=Math.max(freeze,still);still=0}else held++}
    freeze=Math.max(freeze,still)
    const span=gaps.reduce((a,b)=>a+b,0),last=rows.at(-1)??[]
    report.phases[name]={fps:+((rows.length-held)/span*1000).toFixed(1),p50:at(.5),p95:at(.95),max:at(1),freeze:Math.round(freeze),withheld:held,draws:last[2],triangles:last[3]}
    if(shots)await page.screenshot({path:join(out,`${name}.png`)})
  }
  const cx=viewport.width/2,cy=viewport.height/2
  const wait=ms=>page.waitForTimeout(ms)
  const drag=async(ms,dx,dy)=>{
    const steps=Math.round(ms/16)
    await page.mouse.move(cx,cy);await page.mouse.down()
    for(let i=1;i<=steps;i++){
      const a=i/steps*Math.PI*2
      await page.mouse.move(cx+Math.sin(a)*dx,cy+(1-Math.cos(a))*dy);await wait(8)
    }
    await page.mouse.up()
  }
  const wheel=async(notches,delta)=>{await page.mouse.move(cx,cy);for(let i=0;i<notches;i++){await page.mouse.wheel(0,delta);await wait(50)}}

  await phase('open',async()=>{
    await page.evaluate(()=>{window.mapOpened=performance.now();sim.ui.overlook.enter(sim.player.x,sim.player.z,sim.player.yaw)})
    await page.waitForFunction(()=>sim.ui.overlook.active&&!sim.ui.overlook.flying&&sim.ui.overlook.dialog.getAttribute('aria-busy')!=='true',null,{timeout:240_000,polling:'raf'})
    report.openMs=await page.evaluate(()=>Math.round(performance.now()-mapOpened))
  })
  await wait(1500)
  await phase('pan',()=>drag(4000,420,160))
  await phase('zoomOut',async()=>{await wheel(24,100);await wait(2500)})
  // The widest picture must come to rest. Blocks that push each other out of
  // the store would be rebuilt for ever and leave blurred ground on screen.
  report.fillMs=await page.evaluate(async()=>{
    const map=sim.district.map,start=performance.now()
    while(map?.pending&&performance.now()-start<20_000)await new Promise(requestAnimationFrame)
    return map?.pending?null:Math.round(performance.now()-start)
  })
  await phase('panHigh',()=>drag(4000,420,160))
  await phase('turn',async()=>{await page.keyboard.down('e');await wait(3000);await page.keyboard.up('e')})
  await phase('zoomIn',async()=>{await wheel(30,-100);await wait(2500)})
  await phase('panLow',()=>drag(4000,300,120))
  await wait(4000)
  await phase('rest',()=>wait(3000))
  report.errors=errors
  return report
},{args:[
  ...args.includes('--uncapped')?['--disable-gpu-vsync','--disable-frame-rate-limit']:[],
  ...args.includes('--swiftshader')?['--use-angle=swiftshader']:process.platform==='darwin'?['--use-angle=metal','--ignore-gpu-blocklist']:[]
]})

console.log(report.renderer,'open',report.openMs,'ms')
console.table(report.phases)
await writeFile(join(out,'report.json'),JSON.stringify(report,null,2))
if(report.errors.length)throw Error(report.errors.join('\n'))
