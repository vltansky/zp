// The radio in a real audio context without the 3D scene: groups and defaults
// of the station menu, sound in the cabin, from the parked car and in transit,
// fallback of a dead live stream, mute, music switch and node cleanup.
//   node qa/radio.mjs
import assert from 'node:assert/strict'
import {mount} from './mount.mjs'
import {withBrowser} from './harness.mjs'

const html=`<canvas id="game"></canvas><div id="toast" hidden></div><dialog id="cityMenu"><button id="playCity">Грати</button><button id="theme" hidden></button></dialog>
<span id="soundSlot"></span><select id="station"></select><input id="musicSound" type="checkbox"><label><input id="radioVolume" type="range" min="0" max="100" step="5" value="100"></label><button id="music"><span id="radioStatus"></span></button>`
// Every live host in radio.ts: a missed one would reach the real network.
const live=/hitfm|kissfm|radioroks|nasheradio|tvstitch|radiorelax|radiojazz|radioplayer|radiobayraktar|melodiafm|mediaonline/
const source=`
  import {radio,sound} from './src/radio.ts'
  import * as own from './src/radioOwn.ts'
  const connect=AudioNode.prototype.connect,Context=AudioContext
  window.contexts=[]
  window.AudioContext=class extends Context{constructor(){super();contexts.push(this)}}
  AudioNode.prototype.connect=function(to,...rest){
    if(to===this.context.destination){
      const meter=window.meter=this.context.createAnalyser()
      meter.fftSize=8192
      connect.call(this,meter)
    }
    return connect.call(this,to,...rest)
  }
  window.level=()=>{const v=new Float32Array(8192);meter.getFloatTimeDomainData(v);return Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length)}
  const start=AudioBufferSourceNode.prototype.start
  window.started=0
  AudioBufferSourceNode.prototype.start=function(...a){started++;return start.apply(this,a)}
  window.toasts=[];window.sound=sound
  const menu=document.getElementById('cityMenu')
  menu.showModal()
  document.getElementById('playCity').onclick=()=>menu.close()
  const player=window.player={x:0,z:0,yaw:0,view:0,drive:true,belowStreet:false}
  const state=window.state={hour:14,weather:'Clear',paused:false}
  window.set=radio(menu,m=>toasts.push(m),own)
  setInterval(()=>set.frame(player,state),110)
`
await withBrowser(async browser=>{
  const streams=[]
  const telemetry=`window.faults=[];window.used=[]
    export const telemetry={fault:(issue,error,resource,why)=>faults.push(issue+' '+why),used:(feature,choice)=>used.push(feature+':'+choice)}`
  const options={html,css:false,query:'',telemetry,route:request=>{
    if(!live.test(request.url()))return
    streams.push(request.url())
    return {status:404,body:''}
  }}
  const {page,errors}=await mount(browser,source,options)
  const status=()=>page.locator('#radioStatus').innerText()
  const until=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:30000}).catch(async error=>{
    console.error(await page.evaluate(()=>({states:contexts.map(c=>c.state+' '+c.currentTime),level:window.meter&&level(),started,toasts,status:document.querySelector('#radioStatus').innerText,player})))
    throw error
  })
  const mean=async(ms=2500)=>page.evaluate(async ms=>{let s=0,n=0;const end=performance.now()+ms;while(performance.now()<end){s+=level()**2;n++;await new Promise(r=>setTimeout(r,60))}return Math.sqrt(s/n)},ms)
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#station optgroup')].map(g=>[g.label,g.children.length])),[['Прямий ефір',17],['Станції гри',4]])
  assert.equal(await page.evaluate(()=>contexts.length),0,'no context before a gesture')
  await page.locator('#playCity').click()
  await until(()=>window.meter&&level()>.004)
  assert.match(streams[0],/HitFM_Best/)
  assert.equal(await page.evaluate(()=>contexts.length),1)
  await until(()=>toasts.some(t=>t.includes('«Шовковиця»')))
  // All three tries failed: the report names the station that was asked for.
  const report=await page.evaluate(()=>({faults,skipped:used.filter(u=>u.startsWith('radio-skip'))}))
  assert.equal(report.faults.length,1)
  assert.match(report.faults[0],/^radio error \w+ live-10$/)
  assert.deepEqual(report.skipped,['radio-skip:live-10','radio-skip:live-0','radio-skip:live-1'])
  await page.waitForTimeout(2500)
  const cabin=await mean()
  // Out of the car: the same song, muffled, from where it stands.
  await page.evaluate(()=>{Object.assign(player,{drive:false,x:6})})
  await page.waitForTimeout(700)
  const kerb=await mean()
  await page.evaluate(()=>{player.x=30})
  await page.waitForTimeout(700)
  const away=await mean()
  console.log({cabin,kerb,away})
  assert.ok(kerb<cabin*.55&&kerb>away*2&&away>0)
  await page.evaluate(()=>{player.x=80})
  await until(()=>contexts[0].state==='suspended')
  // The power button with nothing in earshot turns the radio on in earphones, then off.
  await page.waitForTimeout(8500)
  assert.equal(await status(),'Увімкнути радіо')
  await page.evaluate(()=>set.toggle())
  await until(()=>contexts[0].state==='running'&&level()>.004)
  assert.equal(await status(),'Вимкнути радіо')
  await page.evaluate(()=>set.toggle())
  await until(()=>contexts[0].state==='suspended')
  // A bus driver has his own station; a minibus driver another.
  await page.evaluate(()=>{toasts.length=0;set.toggle();set.toggle()})
  await page.evaluate(()=>{player.drive=true})
  await until(()=>level()>.004)
  await page.evaluate(()=>{Object.assign(player,{drive:false,x:300,trip:{car:{service:{}}}})})
  await page.evaluate(()=>{if(document.querySelector('#radioStatus').innerText==='Увімкнути радіо')set.toggle()})
  await until(()=>toasts.some(t=>t.startsWith('У водія грає «Передайте за проїзд»')))
  await page.evaluate(()=>{delete player.trip;player.drive=true})
  // The next key walks through every station and wraps.
  await page.locator('#station').selectOption('shovkovytsia')
  const walked=[]
  for(let i=0;i<4;i++){await page.evaluate(()=>set.next());walked.push(await page.locator('#station').inputValue())}
  assert.deepEqual(walked,['zmina','naberezhna','proizd','live-10'])
  // Every stream answers 404 here, so after three tries the car falls back to
  // its own music.
  await until(()=>toasts.some(t=>t.startsWith('Прямий ефір недоступний')))
  await until(()=>level()>.004)
  assert.equal(new Set(streams).size,3)
  await page.locator('#station').selectOption('naberezhna')
  await until(()=>toasts.some(t=>t.includes('Набережна')&&t.includes('·')))
  await page.waitForTimeout(3000)
  const quietPause=mean()
  assert.ok(await quietPause>.002)
  // Scheduling load of the timer while two songs' worth of notes play.
  const rate=await page.evaluate(async()=>{const from=started;await new Promise(r=>setTimeout(r,4000));return (started-from)/4})
  console.log('notes a second',rate)
  assert.ok(rate>1&&rate<60)
  // Mute puts the context to sleep. The music switch closes it.
  await page.evaluate(()=>{sound.muted=true})
  await until(()=>contexts[0].state==='suspended')
  await page.evaluate(()=>{sound.muted=false})
  await until(()=>contexts[0].state==='running'&&level()>.004)
  await page.locator('#musicSound').evaluate(box=>{box.checked=false;box.dispatchEvent(new Event('change'))})
  await until(()=>contexts.every(c=>c.state==='closed'))
  const before=await page.evaluate(()=>started)
  await page.waitForTimeout(600)
  assert.equal(await page.evaluate(()=>started),before,'no note after the switch')
  await page.locator('#musicSound').evaluate(box=>{box.checked=true;box.dispatchEvent(new Event('change'))})
  await until(()=>contexts.at(-1).state==='running'&&level()>.004)
  assert.equal(await page.evaluate(()=>contexts.length),2)
  assert.deepEqual(errors,[])
  // QA pages ignore the saved choice and stay silent.
  const again=await mount(browser,source,{...options,query:'qa',init:()=>{localStorage.setItem('zp-radio-station','zmina');localStorage.setItem('zp-radio-off','0')}})
  await again.page.locator('#playCity').click()
  assert.equal(await again.page.locator('#station').inputValue(),'live-10')
  await again.page.waitForTimeout(800)
  assert.equal(await again.page.evaluate(()=>contexts.length),0)
  const cycle=()=>again.page.evaluate(()=>{
    set.cycle()
    return document.querySelector('#radioStatus').textContent==='Увімкнути радіо'?'off':document.querySelector('#station').value
  })
  const order=[]
  for(let i=0;i<23;i++)order.push(await cycle())
  assert.deepEqual(order,['live-10',...Array.from({length:10},(_,i)=>'live-'+i),...Array.from({length:6},(_,i)=>'live-'+(i+11)),'shovkovytsia','zmina','naberezhna','proizd','off','live-10'])
  assert.equal(await again.page.evaluate(()=>localStorage.getItem('zp-radio-station')),'zmina','a QA page keeps nothing')
  assert.deepEqual(again.errors,[])
})
await withBrowser(async browser=>{
  // A live stream that answers plays as before and only changes its volume.
  const {page,errors}=await mount(browser,source.replace("const menu=","window.tracks=[];window.Audio=class extends Audio{constructor(...a){super(...a);tracks.push(this)}};const menu="),{html,css:false,query:'',
    init:()=>localStorage.setItem('zp-radio-station','gone'),
    route:request=>live.test(request.url())?{path:'assets/khorta-menu.mp3',contentType:'audio/mpeg'}:undefined})
  const stream=()=>page.evaluate(()=>{const t=tracks.at(-1);return {src:t.src,volume:t.volume,muted:t.muted}})
  await page.locator('#playCity').click()
  await page.waitForFunction(()=>tracks.at(-1)?.src.includes('hitfm')&&tracks.at(-1).currentTime>0)
  assert.equal((await stream()).volume,.14)
  await page.evaluate(()=>{set.toggle();set.cycle()})
  await page.waitForFunction(()=>tracks.length===2&&tracks[1].currentTime>0)
  assert.match((await stream()).src,/hitfm/)
  await page.evaluate(()=>Object.assign(player,{drive:false,x:10}))
  await page.waitForFunction(()=>tracks.at(-1).volume<.1&&tracks.at(-1).volume>0)
  await page.evaluate(()=>{player.x=70})
  await page.waitForFunction(()=>tracks.at(-1).muted)
  await page.evaluate(()=>{player.drive=true})
  await page.waitForFunction(()=>!tracks.at(-1).muted&&tracks.at(-1).volume===.14)
  // Someone talks nearby: the music steps back and returns to the same loudness.
  await page.evaluate(()=>{state.talking=true})
  await page.waitForFunction(()=>tracks.at(-1).volume<.04&&!tracks.at(-1).muted)
  await page.evaluate(()=>{state.talking=false})
  await page.waitForFunction(()=>tracks.at(-1).volume>.137)
  const slide=value=>page.locator('#radioVolume').evaluate((input,value)=>{input.value=value;input.dispatchEvent(new Event('input'));input.dispatchEvent(new Event('change'))},value)
  await slide('50')
  await page.waitForFunction(()=>Math.abs(tracks.at(-1).volume-.035)<.002)
  assert.equal(await page.evaluate(()=>localStorage.getItem('zp-radio-volume')),'50')
  await slide('0')
  await page.waitForFunction(()=>tracks.at(-1).muted)
  await slide('100')
  await page.waitForFunction(()=>!tracks.at(-1).muted&&tracks.at(-1).volume>.137)
  assert.deepEqual(errors,[])
})
await withBrowser(async browser=>{
  // The last station and a radio turned off survive a car change and a new visit.
  const context=await browser.newContext()
  // Every visit is a new page over the same storage, as after a reload.
  let page
  const errors=[]
  const visit=async()=>{
    await page?.close()
    const next=await mount({newPage:options=>context.newPage(options)},source,{html,css:false,query:'',
      route:request=>live.test(request.url())?{status:404,body:''}:undefined})
    page=next.page
    page.on('pageerror',e=>errors.push(e.message))
    errors.push(...next.errors)
    await page.locator('#playCity').click()
  }
  const seen=()=>page.evaluate(()=>[document.querySelector('#station').value,document.querySelector('#radioStatus').textContent])
  // The label settles on the first radio frame, about 110 ms after the visit.
  const settled=async(...want)=>{
    await page.waitForFunction(want=>document.querySelector('#radioStatus').textContent===want,want[1],{timeout:10000}).catch(()=>{})
    assert.deepEqual(await seen(),want)
  }
  const on='Вимкнути радіо',off='Увімкнути радіо'
  await visit()
  await page.waitForFunction(()=>toasts.some(t=>t.startsWith('Прямий ефір недоступний')))
  assert.equal(await page.evaluate(()=>localStorage.getItem('zp-radio-station')),null,'a spare station is not a choice')
  await page.locator('#station').selectOption('zmina')
  await page.waitForFunction(()=>window.meter&&level()>.004)
  await visit()
  await settled('zmina',on)
  await page.waitForFunction(()=>toasts.some(t=>t.includes('«Третя зміна»'))&&level()>.004)
  await page.evaluate(()=>set.toggle())
  await page.evaluate(()=>{Object.assign(player,{drive:false,x:300})})
  await page.waitForTimeout(400)
  await page.evaluate(()=>{player.drive=true})
  await page.waitForTimeout(400)
  assert.deepEqual(await seen(),['zmina',off],'another car stays silent')
  await visit()
  await page.keyboard.press('KeyW')
  await page.waitForTimeout(1500)
  assert.deepEqual(await seen(),['zmina',off])
  assert.equal(await page.evaluate(()=>contexts.length),0,'a radio turned off stays silent after a reload')
  // R turns the kept station back on, and that is remembered too.
  await page.evaluate(()=>set.cycle())
  await settled('zmina',on)
  await visit()
  await settled('zmina',on)
  assert.deepEqual(errors,[])
})
await withBrowser(async browser=>{
  // A touch choice goes through the same selector as the settings menu.
  const {page,errors}=await mount(browser,source+`
    import {radioWheel} from './src/radioWheel.ts'
    document.body.classList.add('touchUi','driving')
    const wheel=radioWheel(set,active=>state.paused=active)
    addEventListener('keydown',e=>{if(e.code==='KeyR')wheel.press(e)})
  `,{html:html+'<button id="viewSeat"></button>',hasTouch:true,viewport:{width:844,height:390},route:r=>live.test(r.url())?{status:404,body:''}:undefined})
  await page.tap('#playCity')
  await page.tap('#radioBtn')
  assert.equal(await page.locator('[data-station]').count(),17)
  await page.tap('#radioGroup')
  assert.equal(await page.locator('[data-station]').count(),4)
  await page.tap('[data-station=zmina]')
  await page.waitForFunction(()=>!state.paused)
  assert.equal(await page.locator('#station').inputValue(),'zmina')
  await page.setViewportSize({width:320,height:568})
  await page.tap('#radioBtn')
  assert.equal(await page.locator('[data-station=zmina]').getAttribute('aria-pressed'),'true')
  await page.tap('#radioOff')
  await page.waitForFunction(()=>!state.paused)
  assert.equal(await page.evaluate(()=>set.current()),'')
  await page.tap('#radioBtn')
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!state.paused)
  // R on a keyboard: a tap steps to the next station, a hold opens the wheel.
  const station=()=>page.locator('#station').inputValue(),from=await station()
  await page.keyboard.down('r');await page.waitForTimeout(500);await page.keyboard.up('r')
  assert.ok(await page.locator('#radioWheel').evaluate(d=>d.open))
  assert.equal(await station(),from,'holding does not step')
  // Neighbours keep a finger's width on the smallest phone.
  await page.evaluate(()=>{if(document.querySelectorAll('[data-station]').length<17)document.querySelector('#radioGroup').click()})
  const gaps=await page.evaluate(()=>{
    const boxes=[...document.querySelectorAll('[data-station],#radioOff')].map(b=>b.getBoundingClientRect())
    return {small:Math.min(...boxes.map(b=>b.width)),out:boxes.some(b=>b.left<0||b.right>innerWidth),
      near:Math.min(...boxes.flatMap((a,i)=>boxes.slice(i+1).map(b=>Math.hypot(a.x-b.x,a.y-b.y))))}
  })
  assert.ok(gaps.small>43.5&&gaps.near>=44&&!gaps.out,JSON.stringify(gaps))
  await page.keyboard.press('r')
  await page.waitForFunction(()=>!state.paused)
  assert.equal(await station(),from,'closing does not step')
  await page.keyboard.press('r')
  await page.waitForFunction(()=>set.current()!=='')
  assert.deepEqual(errors,[])
})
