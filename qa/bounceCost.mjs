// What reflected sunlight costs, on one build and one page: blocks of frames
// with the light on and off alternate, so drift of the host hits both alike.
// A readback after each frame includes rasterisation. SwiftShader runs vertex
// and fragment work on the CPU: read the ratio, never the milliseconds.
// The default view is tiny: the light only adds vertex work, so few pixels show
// its worst case. --full gives an ordinary frame.
//   node qa/bounceCost.mjs [--mobile] [--full] [--only id,id] [--rounds 12]
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {withBrowser,openGame,jumpTarget} from './harness.mjs'

const args=process.argv.slice(2),opt=name=>{const i=args.indexOf('--'+name);return i<0?undefined:args[i+1]}
const mobile=args.includes('--mobile'),full=args.includes('--full'),rounds=Number(opt('rounds')??12)
const only=(opt('only')??'home,bulvar').split(',')
const cameras=JSON.parse(await readFile('qa/cameras.json','utf8'))
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{query:'qa&reference'+(mobile?'&mobile=1':''),frames:2,console:true,
    timeout:180_000,viewport:full?mobile?{width:390,height:844}:{width:800,height:500}:{width:160,height:100},...mobile?{hasTouch:true,isMobile:true}:{}})
  page.setDefaultTimeout(180_000)
  const rows=[]
  for(const id of only){
    await page.evaluate(({place,pose})=>{
      const {sky,player,district}=sim
      sky.hour=14;sky.weather='Clear';sky.set()
      sim.jump({...sim.city.places[0],...place},pose)
      district.update(player.x,player.z,player.yaw,sky.quality)
      district.load(Infinity)
    },jumpTarget(cameras.find(c=>c.id===id)))
    const start=await page.evaluate(()=>sim.stats.frames)
    await page.waitForFunction(start=>sim.stats.frames>start+12&&!sim.bounce.busy&&!sim.glazing.busy,start)
    rows.push({id,...await page.evaluate(async rounds=>{
      const {bounce,renderer}=sim,gl=renderer.getContext(),pixel=new Uint8Array(4)
      const frames=[[],[]],scripts=[[],[]],light=bounce.frame
      let own=0
      bounce.frame=function(...input){
        const a=performance.now()
        light.apply(this,input)
        own+=performance.now()-a
      }
      const raf=window.requestAnimationFrame
      let take=null
      // One game loop: time its callback, then wait for the raster.
      window.requestAnimationFrame=f=>raf.call(window,t=>{
        own=0
        const a=performance.now()
        f(t)
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        take?.(performance.now()-a,own)
      })
      // The fleet and off-camera materials keep compiling in the background, so
      // the program count cannot tell a stall. Three recompiles a material only
      // when its version rises.
      const versions=()=>{
        const lit=new Map()
        for(const {lod,group} of sim.district.pages.values())if(lod<2)group.traverse(o=>{
          const m=o.material
          if(m?.userData?.wallShade||m?.userData?.page)lit.set(m.uuid,m.version)
        })
        return lit
      }
      const before=versions()
      for(let r=0;r<2*rounds;r++){
        // on off off on: a steady slowdown cancels out.
        const on=[1,0,0,1][r%4]
        bounce.strength=on
        await new Promise(done=>{
          let n=0
          take=(ms,script)=>{if(n++>1){frames[on].push(ms);scripts[on].push(script)}if(n===7){take=null;done()}}
        })
      }
      window.requestAnimationFrame=raf
      bounce.frame=light;bounce.strength=1
      // Main-thread price of a new window: every street page and the upload.
      const {eye,height,sun,dir,pages}={eye:sim.cam.position,height:2,sun:sim.sky.sun,dir:sim.sky.dir,pages:sim.district.pages}
      const renew=[]
      for(let r=0;r<5;r++){
        bounce.accept({...bounce.data})
        let filled=0,worst=0
        for(;filled<pages.size;filled++){
          const a=performance.now()
          bounce.frame(eye,height,sun,dir,true,pages.values())
          worst=Math.max(worst,performance.now()-a)
        }
        const a=performance.now()
        renderer.initTexture(bounce.map);gl.finish()
        renew.push(worst+performance.now()-a)
      }
      let vertices=0
      for(const {lod,group} of pages.values())if(lod<2)group.traverse(o=>{if(o.material?.userData?.wallShade)vertices+=o.geometry.attributes.position.count})
      const median=a=>a.sort((x,y)=>x-y)[a.length>>1]
      const off=median(frames[0]),on=median(frames[1])
      return {offMs:+off.toFixed(1),onMs:+on.toFixed(1),change:+((on/off-1)*100).toFixed(1)+'%',
        scriptMs:+median(scripts[1]).toFixed(3),windowMs:+median(renew).toFixed(2),wallVertices:vertices,programs:renderer.info.programs.length,
        materials:before.size,touched:[...versions()].filter(([id,v])=>before.has(id)&&before.get(id)!==v).length,
        traces:bounce.stats.jobs,failed:bounce.stats.failed}
    },rounds)})
  }
  console.table(rows)
  // Strength is a uniform. A touched material would stall play.
  for(const row of rows){
    assert.ok(row.materials>0)
    assert.equal(row.touched,0)
    assert.equal(row.failed,0)
    assert.ok(row.traces>0)
  }
  assert.deepEqual(errors,[])
})
