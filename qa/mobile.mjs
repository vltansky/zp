import {visitPlace} from './placeMenu.mjs'
import {dialClearance} from './speedometer.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {launch} from './harness.mjs'
import {serverFor} from './servers.mjs'

// Touch controls on a served build: `pnpm build && pnpm mobile [url] [dir]`.
// Without a URL it starts its own vite preview of dist/ on a free port.
// One browser runs the phone viewports and a desktop check in turn. A
// third argument picks phases, e.g. `portrait,drag`, for a slow machine.
// `landscape:car`, `:move` and `:multi` split one viewport into short runs.
const server=await serverFor(process.argv[2],'preview')
const root=process.argv[2]||server.game
const dir=process.argv[3]||'dist/mobile'
const only=(process.argv[4]||'portrait,landscape,drag,desktop').split(',')
await mkdir(dir,{recursive:true})
const result={url:root,phases:only,viewports:{},errors:[]}
const phones=[['portrait',{width:390,height:844}],['landscape',{width:844,height:390}]].filter(([name])=>only.some(o=>o.split(':')[0]===name))
const browser=await launch()
const open=async(viewport,touch,query='?qa')=>{
  const context=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1})
  const page=await context.newPage()
  page.on('pageerror',e=>result.errors.push(e.message))
  page.on('crash',()=>result.errors.push('Renderer crashed'))
  page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text())})
  await page.goto(new URL(query,root).href)
  page.setDefaultTimeout(240000)
  await page.waitForFunction(()=>window.sim?.stats.frames>2)
  // The low preset keeps SwiftShader frames short. Controls do not depend
  // on streamed tiles, so the check never waits for the district queue.
  await page.evaluate(()=>{sim.sky.quality=0;sim.sky.set();sim.resize();sim.renderer.setPixelRatio(.5)})
  return {context,page}
}
const frames=async(page,n)=>page.waitForFunction(f=>sim.stats.frames>=f,await page.evaluate(n=>sim.stats.frames+n,n))
const home=async page=>{await visitPlace(page);await frames(page,2)}
const state=page=>page.evaluate(()=>{const p=sim.player;return {x:p.x,z:p.z,yaw:p.yaw,view:p.view,speed:p.speed,drive:p.drive}})
// Visible HUD boxes. The stick base and action buttons must clear every
// other control, the place name and the radar.
const layout=(page,labels=false)=>page.evaluate(labels=>{
  // Startup labels expire on wall time. Measure their wider row in one
  // frame even if a slow browser has already dismissed the hints.
  const restore=labels&&!document.body.classList.contains('naming')
  if(restore)document.body.classList.add('naming')
  const box=s=>[...document.querySelectorAll(s)].filter(e=>e.checkVisibility()).map(e=>{
    const r=e.getBoundingClientRect();return {s:e.id||s,l:r.left,t:r.top,r:r.right,b:r.bottom}
  })
  const hud=['#place','#bar','#action','#speed','#radar','#goal','#toast','#hint'].flatMap(box)
  const mine=[...box('#base'),...box('#pad button')]
  if(restore)document.body.classList.remove('naming')
  const hit=(a,b)=>a.l<b.r&&b.l<a.r&&a.t<b.b&&b.t<a.b
  return {
    touchUi:document.body.classList.contains('touchUi'),mine,
    overlaps:mine.flatMap(a=>[...hud,...mine.filter(b=>b!==a)].filter(b=>hit(a,b)).map(b=>a.s+'/'+b.s)),
    outside:mine.filter(a=>a.l<0||a.t<0||a.r>innerWidth||a.b>innerHeight).map(a=>a.s),
    hint:box('#hint').length
  }
},labels)
// CDP touch points keep their ids, so two fingers move at once.
const fingers=async(page,session,plan,steps=8,hold=0)=>{
  const at=k=>plan.map(([id,[x,y],[dx,dy]])=>({id,x:x+dx*k,y:y+dy*k}))
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:at(0)})
  try{
    for(let i=1;i<=steps;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:at(i/steps)})
    if(hold&&await page.evaluate(()=>sim.replay?.hold)){
      // Count simulation frames only while the gesture is held. CDP can take
      // many more frames to deliver the next event under parallel browser load.
      await page.evaluate(n=>{
        const replay=sim.replay
        replay.pose=()=>{
          if(--n===0){replay.hold=true;delete replay.pose}
        }
        replay.hold=false
      },hold)
      await page.waitForFunction(()=>sim.replay.hold)
    }else if(hold)await frames(page,hold)
  }finally{await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
}
// 1-3 digit speeds and the unit stay inside the gauge arc with room to spare.
const dialFits=async(page,report)=>{
  report.dial=await dialClearance(page)
  for(const [kmh,c] of Object.entries(report.dial))assert.ok(c.digits>=3&&c.label>=3&&c.gap>=2,'speed '+kmh+' clears the gauge arc')
}
const centre=async page=>{const b=await page.locator('#base').boundingBox();return [b.x+b.width/2,b.y+b.height/2]}
try{
  for(const [name,viewport] of phones){
    const {context,page}=await open(viewport,true,name==='landscape'?'?qa&reel&lang=en':'?qa&reel')
    const report=result.viewports[name]={viewport}
    const part=k=>only.includes(name)||only.includes(name+':'+k)
    try{
      await frames(page,2)
      const session=await context.newCDPSession(page)
      const right=[viewport.width*.72,viewport.height*.42]
      if(part('car')){
        const ui=await layout(page)
        report.layout=ui
        assert.deepEqual((await layout(page,true)).overlaps,[],'camera and exit labels clear both thumbs')
        assert.ok(ui.touchUi&&!ui.hint,'touch layout is active')
        assert.deepEqual(ui.mine.map(m=>m.s),['base','FootBrake','Nitro'],'stick, brake and nitro')
        assert.deepEqual(ui.overlaps,[]);assert.deepEqual(ui.outside,[])
        assert.ok(ui.mine.every(b=>b.r-b.l>=44&&b.b-b.t>=44),'touch targets fit a thumb')
        assert.ok(ui.mine.find(b=>b.s==='FootBrake').b>viewport.height-50,'brake is at the lower edge')
        assert.equal(await page.locator('#find,#transport,#speed #nitro').filter({visible:true}).count(),0)
        await page.screenshot({path:`${dir}/${name}-drive.jpg`,type:'jpeg',quality:82})
        // A fresh launch sits in the car: the stick is throttle and wheel.
        const gasVisible=()=>page.locator('#knob').evaluate((knob,label)=>getComputedStyle(knob,'::after').content.includes(label),name==='landscape'?'Gas':'Газ')
        assert.ok(await gasVisible(),'idle stick identifies the throttle')
        const car=await state(page)
        const [,y]=await centre(page)
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:7,x:8,y}]})
        assert.equal(await page.evaluate(()=>sim.ui.thumb.value.power),0,'edge touches start with no deflection')
        assert.ok(!await gasVisible(),'held stick clears the label')
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        // On software WebGL a 30-frame turn can cover 42 m before nitro.
        // Use the game's replay clock for both gestures on the same stretch.
        await page.evaluate(()=>{sim.replay.step=1000/60;sim.replay.hold=true})
        assert.ok(await gasVisible(),'release restores the throttle label')
        await fingers(page,session,[[1,await centre(page),[0,0]]],1,12)
        const straight=await state(page)
        assert.ok(straight.speed>car.speed,'holding the centre accelerates without a swipe')
        await fingers(page,session,[[1,await centre(page),[40,-52]]],8,30)
        const drove=await state(page)
        report.drive={moved:Math.hypot(drove.x-car.x,drove.z-car.z),yaw:drove.yaw-car.yaw,drive:drove.drive}
        assert.ok(drove.drive&&report.drive.moved>.3&&report.drive.yaw>.005,'the stick drives and steers the car')
        const nitro=await page.locator('#pad #Nitro').boundingBox()
        const pedal=[nitro.x+nitro.width/2,nitro.y+nitro.height/2]
        await fingers(page,session,[[1,await centre(page),[-50,0]],[2,pedal,[0,0]]],3,8)
        assert.ok((await state(page)).speed>drove.speed,'nitro accelerates while steering sideways')
        assert.equal(await page.evaluate(()=>sim.ui.keys.has('Nitro')),false)
        await page.evaluate(()=>{sim.replay.hold=false;sim.player.speed=0})
        // Read the speed under the thumb: the car coasts to a stop after release.
        const [px,py]=await centre(page),pull=dy=>[{id:1,x:px,y:py+dy}]
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pull(0)})
        await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pull(50)})
        await frames(page,30)
        report.reverse=(await state(page)).speed
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        assert.ok(report.reverse<-1,'pulling the stick down reverses')
        await page.evaluate(()=>{delete sim.replay.step})
        await home(page)
        await page.waitForFunction(()=>!sim.player.drive)
        assert.ok(!await gasVisible(),'walking hides the throttle label')
        assert.deepEqual((await layout(page)).mine.map(m=>m.s),['base','myCar','Space'],'walking shows the stick, the way back to the car and jump')
        await page.screenshot({path:`${dir}/${name}.jpg`,type:'jpeg',quality:82})
        await page.tap('#myCar')
        await page.waitForFunction(()=>sim.player.drive)
      }
      if(part('move')){
        await home(page)
        await page.waitForFunction(()=>!sim.player.drive)
        // On foot: forward, then a right-side drag turns the walker.
        const start=await state(page)
        const clock=()=>page.evaluate(()=>({frames:sim.stats.frames,ms:performance.now()}))
        const from=await clock()
        // Walking integrates time as well, so it needs the same long hold.
        await fingers(page,session,[[1,await centre(page),[0,-50]]],8,30)
        const to=await clock(),walked=await state(page)
        report.walk={moved:Math.hypot(walked.x-start.x,walked.z-start.z),frames:to.frames-from.frames,ms:to.ms-from.ms}
        assert.ok(report.walk.moved>.3,'the stick walks the player')
        await home(page)
        const look=await state(page)
        await fingers(page,session,[[2,right,[-110,24]]],8,1)
        const turned=await state(page)
        report.look={yaw:turned.yaw-look.yaw}
        assert.ok(Math.abs(report.look.yaw)>.3,'a right-side drag turns the camera')
      }
      if(part('multi')){
        // Both thumbs at once: walk and look in the same gesture.
        await home(page)
        await page.waitForFunction(()=>!sim.player.drive)
        const both=await state(page),base=await centre(page)
        await fingers(page,session,[[3,base,[18,-56]],[4,right,[90,0]]],8,8)
        const after=await state(page)
        report.multi={moved:Math.hypot(after.x-both.x,after.z-both.z),yaw:after.yaw-both.yaw}
        assert.ok(report.multi.moved>.3&&report.multi.yaw>.3,'stick and look work together')
        assert.equal(await page.evaluate(()=>sim.ui.thumb.id===undefined&&!sim.ui.look&&!sim.ui.dragging),true,'both fingers release')
      }
    }finally{await context.close()}
  }
  // Hold the stick on the run ring and a look finger while capturing, then
  // let the browser cancel both touches.
  if(only.includes('drag')){
    const {context,page}=await open({width:390,height:844},true)
    try{
      await home(page)
      const session=await context.newCDPSession(page),[x,y]=await centre(page)
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:5,x,y},{id:6,x:290,y:380}]})
      for(let i=1;i<=8;i++){
        await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:5,x:x+i*2.5,y:y-i*7.5},{id:6,x:290+i*6,y:380}]})
      }
      await frames(page,2)
      const held=await page.evaluate(()=>({held:document.querySelector('#base').classList.contains('held'),run:document.querySelector('#base').classList.contains('run')}))
      await page.screenshot({path:`${dir}/active-drag.jpg`,type:'jpeg',quality:82})
      await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
      await frames(page,2)
      result.activeDrag={...held,releasedOnCancel:await page.evaluate(()=>sim.ui.thumb.id===undefined&&!document.querySelector('#base').classList.contains('held'))}
      assert.ok(held.held&&held.run&&result.activeDrag.releasedOnCancel,'the rim lights for a run and cancel releases the stick')
    }finally{await context.close()}
  }
  if(only.includes('desktop'))for(const [query,touch,expect] of [['?qa',false,false],['?qa&touch=1',false,true]]){
    const {context,page}=await open({width:1280,height:800},touch,query)
    try{
      const ui=await layout(page)
      result.viewports['desktop'+query]={touchUi:ui.touchUi,controls:ui.mine.length,hint:ui.hint}
      assert.equal(ui.touchUi,expect)
      assert.equal(ui.mine.length>0,expect,expect?'?touch=1 forces the stick':'desktop shows no stick')
      if(!expect){
        // Both desktop layouts have the dial. Full HUD adds the forward gear.
        assert.ok(await page.locator('#speed > svg').isVisible())
        assert.ok(await page.locator('#gear').isHidden())
        await page.evaluate(()=>document.getElementById('fullHud').click())
        assert.ok(await page.locator('#gear').isVisible())
        await dialFits(page,result.viewports['desktop'+query])
        await page.evaluate(()=>document.getElementById('fullHud').click())
      }
      // The opening spawns in a car, where the speedometer replaces the
      // key hint. On foot the hint returns.
      if(!expect){
        if(await page.evaluate(()=>sim.player.drive))await page.keyboard.press('KeyF');await frames(page,2)
        assert.equal((await layout(page)).hint,1,'desktop keeps the key hint on foot')
      }
    }finally{await context.close()}
  }
  assert.deepEqual(result.errors,[])
}catch(e){result.errors.push(e.message)}
finally{
  await browser.close()
  result.pass=!result.errors.length
  await writeFile(`${dir}/mobile-${only.join('-')}.json`,JSON.stringify(result,null,2)+'\n')
  console.log(JSON.stringify(result,(k,v)=>typeof v==='number'?+v.toFixed(3):v,1))
  if(!result.pass)process.exitCode=1
}
