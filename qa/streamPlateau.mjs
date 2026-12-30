import assert from 'node:assert/strict'
import {withBrowser,openGame,settle} from './harness.mjs'

// Memory over a long drive: `node qa/streamPlateau.mjs [file] [laps]`.
// The camera crosses the city from the avenue to the dam, the palace of
// culture and back, streaming as in play. Shared landmark materials can
// finish loading after the first pass. Run one full warmup in addition to
// the requested measured laps, keeping the route and frame cadence identical.
const file=process.argv[2],laps=Number(process.argv[3]??3)
const stops=['april','dk','circus','damba','festival','home','april'],step=100
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,query:'qa',viewport:{width:320,height:200},timeout:600_000})
  page.setDefaultTimeout(600_000)
  const client=await page.context().newCDPSession(page)
  // Vehicles and people come and go at random. The low preset keeps
  // SwiftShader frames short and streams the same way.
  await page.evaluate(()=>{sim.ui.traffic=false;sim.sky.quality=0;sim.sky.set();sim.resize();sim.renderer.setPixelRatio(.5);if(sim.player.drive)sim.player.toggle()})
  const read=async()=>{
    await client.send('HeapProfiler.collectGarbage')
    const {usedSize}=await client.send('Runtime.getHeapUsage')
    return {heapMB:+(usedSize/2**20).toFixed(1),...await page.evaluate(()=>({pages:sim.district.pages.size,
      geometries:sim.renderer.info.memory.geometries,textures:sim.renderer.info.memory.textures,
      programs:sim.renderer.info.programs.length,
      objects:(()=>{let n=0;sim.fleet.group.parent.traverse(()=>n++);return n})()}))}
  }
  const measured=[]
  for(let lap=0;lap<=laps+1;lap++){
    let peak={geometries:0,textures:0,pages:0},metres=0
    if(lap){
      const result=await page.evaluate(async({stops,step})=>{
        const peak={geometries:0,textures:0,pages:0},points=stops.map(id=>sim.city.places.find(p=>p.id===id).p)
        let metres=0
        for(let k=1;k<points.length;k++){
          const [ax,az]=points[k-1],[bx,bz]=points[k],length=Math.hypot(bx-ax,bz-az)
          metres+=length
          for(let d=0;d<length;d+=step){
            const {player:p,world}=sim
            p.x=ax+(bx-ax)*d/length;p.z=az+(bz-az)*d/length;p.y=world.ground(p.x,p.z)
            p.yaw=Math.atan2(bx-ax,az-bz)
            const frame=sim.stats.frames
            while(sim.stats.frames===frame)await new Promise(r=>requestAnimationFrame(r))
            const {geometries,textures}=sim.renderer.info.memory
            peak.geometries=Math.max(peak.geometries,geometries);peak.textures=Math.max(peak.textures,textures)
            peak.pages=Math.max(peak.pages,sim.district.pages.size)
          }
        }
        return {peak,metres:Math.round(metres)}
      },{stops,step})
      ;({peak,metres}=result)
    }
    await page.evaluate(id=>sim.jump(sim.city.places.find(p=>p.id===id)),stops[0])
    await settle(page,{frames:3,glazing:false,timeout:600_000})
    // Street pages can settle before the map finishes uploading its masks
    // one at a time. Compare the same warmed overview on every return.
    await page.waitForFunction(()=>sim.district.mapRested)
    const row={lap,metres,...await read(),peak}
    if(lap>1)measured.push(row)
    console.log(JSON.stringify(row))
  }
  const [before,after]=[measured[0],measured.at(-1)]
  assert.equal(after.pages,before.pages,'the same pages stay loaded')
  assert.ok(after.geometries<=before.geometries+4,'geometries plateau')
  assert.ok(after.textures<=before.textures+4,'textures plateau')
  assert.ok(after.objects<=before.objects+4,'scene objects plateau')
  assert.ok(after.heapMB<=before.heapMB*1.05+5,'JS heap plateaus')
  assert.deepEqual(errors,[])
})
