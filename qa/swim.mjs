import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {withBrowser,openGame} from './harness.mjs'

// Wades in at the embankment, swims both strokes, climbs a pier and uses the
// button, in the built game: `node qa/swim.mjs [dir] [file] [phone]`.
const args=process.argv.slice(2),phone=args.includes('phone'),[dir,file]=args.filter(a=>a!=='phone')
if(dir)await mkdir(dir,{recursive:true})
const view=phone?{viewport:{width:300,height:560},hasTouch:true,isMobile:true}:{viewport:{width:800,height:450}}
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,query:'qa',...view,console:true,maxLength:500,setup:p=>p.setDefaultTimeout(180_000),init:()=>{
    // Software drawing takes seconds a frame. Frames between pictures run without it.
    window.blank=false
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
      const draw=WebGL2RenderingContext.prototype[name]
      WebGL2RenderingContext.prototype[name]=function(...a){if(!window.blank)draw.apply(this,a)}
    }
    const get=WebGL2RenderingContext.prototype.getExtension
    WebGL2RenderingContext.prototype.getExtension=function(name){
      const found=get.call(this,name)
      if(name==='WEBGL_multi_draw'&&found&&!found.hushed){
        found.hushed=true
        for(const key of ['multiDrawArraysWEBGL','multiDrawElementsWEBGL','multiDrawElementsInstancedWEBGL']){
          const draw=found[key]
          found[key]=function(...a){if(!window.blank)draw.apply(found,a)}
        }
      }
      return found
    }
  }})
  const shot=name=>dir&&page.screenshot({path:dir+'/'+name+'.png',timeout:120_000})
  const draw=(n=3)=>page.evaluate(async n=>{
    sim.district.load(Infinity)
    for(let i=0;i<n;i++)await new Promise(requestAnimationFrame)
  },n)
  const place=(x,z,yaw)=>page.evaluate(([x,z,yaw])=>{
    sim.jump({...sim.city.places[0],id:'swim',p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]})
    sim.player.yaw=yaw
  },[x,z,yaw])
  // Moves without drawing, then holds the keys while a few frames are drawn.
  const go=(seconds,keys=[],fast=false)=>page.evaluate(async([seconds,keys,fast])=>{
    const p=sim.player,f=Number(keys.includes('KeyW'))
    for(let i=0;i<seconds*60;i++)p.tick(1/60,f,0,fast,false,false)
    for(const code of keys)sim.ui.keys.add(code)
    window.blank=true
    const t=performance.now()
    for(let i=0;i<14||performance.now()-t<1200;i++)await new Promise(requestAnimationFrame)
    window.blank=false
    for(let i=0;i<2;i++)await new Promise(requestAnimationFrame)
    const {x,y,z,swim}=p
    return {x,y,z,floating:!!swim?.floating,swim:!!swim,lean:swim?.stroke.lean,fast:swim?.stroke.fast,body:sim.walker?.body.visible,draws:sim.stats.draws,mode:document.getElementById('mode').textContent,modeHidden:document.getElementById('mode').hidden,jump:document.getElementById('Space').hidden}
  },[seconds,fast?[...keys,'ShiftLeft']:keys,fast])
  const lift=()=>page.evaluate(()=>sim.ui.keys.clear())

  await place(-195,1763,3.84);await draw(2);await shot('0-bank')
  let r=await go(4,['KeyW'])
  assert.ok(r.swim,'wades in');await shot('1-wading')
  r=await go(9,['KeyW']);console.log(r)
  assert.ok(r.floating&&r.body&&r.lean>.5,'swims in view of the camera')
  assert.match(r.mode,/На берег/);assert.ok(r.jump&&!r.modeHidden)
  assert.ok(await page.evaluate(()=>document.getElementById('cigarette').hidden),'nobody lights up in the water')
  await shot('2-breaststroke')
  r=await go(4,['KeyW'],true);console.log(r)
  assert.ok(r.fast>.5);await shot('3-crawl')
  await lift();r=await go(5);console.log(r)
  assert.ok(r.lean<.3);await shot('4-resting')
  await page.evaluate(()=>document.getElementById('mode').click())
  r=await go(1);assert.ok(!r.swim,'the button leads ashore');await shot('5-ashore')
  // A dive beside the beach pier.
  await page.evaluate(()=>{const p=sim.player;p.x=-872;p.z=1448;p.yaw=.9;p.y=sim.world.height(p.x,p.z);p.enterWater(9)})
  r=await go(.12);assert.ok(r.swim);await shot('6-splash')
  assert.deepEqual(errors,[])
})
