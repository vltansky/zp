import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {shot,withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// The task of the day: the card in the city, the page with the streak and the page
// that tells what comes tomorrow. Usage: node qa/daily.mjs [screenshot folder].
// The drive itself is in qa/daily.spec.ts.
const dir=process.argv[2]
const html=(await readFile('index.html','utf8')).match(/<meta name="viewport"[^>]*>/)[0]+'<canvas id="game"></canvas><div id="ui"></div>'
const source=`
  import {PerspectiveCamera} from 'three'
  import {Controls} from './src/control.ts'
  import {menuReady} from './src/menu.ts'
  import {createDesk} from './src/games/index.ts'
  import {dailyCard} from './src/daily/card.ts'
  import {eveningCard} from './src/daily/eveningCard.ts'
  import {kyivDay} from './src/daily/calendar.ts'
  import {errandGame} from './src/daily/errandRun.ts'
  import {taskOf} from './src/daily/tasks.ts'
  const place={id:'test',name:'Запоріжжя',p:[0,0]}
  const world={cells:new Map(),near:()=>({walls:[]}),wet:()=>true,wall:()=>true,ground:()=>0,city:{bounds:[0,0,100,100],places:[place],buildings:[]},street:()=>({edge:{r:{name:'вулиця Правди'}}})}
  const player={drive:true,model:0,x:74.8,z:-111.18,yaw:Math.PI/2,world}
  window.controls=new Controls(player,{set(){},weather:'Clear'},()=>{},()=>{},place,['Таврія'],new PerspectiveCamera(),{})
  menuReady()
  controls.mode()
  const root=document.getElementById('ui')
  window.toasts=[]
  window.desk=createDesk({root,touch:controls.touch,hold(){},restoreWeather(){},finds(){},modes:()=>[{title:'5 на 5',note:'Покликати всіх на матч　›',use(){}}],toast:t=>toasts.push(t),player,world})
  window.start=()=>dailyCard(controls.touch,()=>!controls.paused,()=>desk.daily.open('road'))
  window.finish=()=>{const errand=taskOf(kyivDay()),game=errandGame(errand);desk.daily.finished({id:'daily-'+errand.id,kind:'daily',level:0,title:errand.title,errand},desk.daily.complete(kyivDay()))}
  window.joins=0
  window.pitch={joined:false,playing:false,offer:()=>({use(){joins++;pitch.joined=true}})}
  window.startEvening=()=>eveningCard(controls.touch,()=>pitch)
  window.today=()=>taskOf(kyivDay()).title
`
const day=n=>'day-2027-01-'+String(n).padStart(2,'0')
await withBrowser(browser=>Promise.all([false,true].map(async phone=>{
  const {page,errors}=await mount(browser,source,{html,timezoneId:'Europe/Kyiv',query:'qa'+(phone?'&touch=1':''),
    viewport:phone?{width:360,height:780}:{width:1280,height:800},...(phone?{isMobile:true,hasTouch:true}:{})})
  const name=phone?'phone':'desktop'
  const picture=async what=>{if(dir)await shot(page,dir,name+'-'+what)}
  const fits=async(root,what)=>{
    await page.locator(root).evaluate(e=>{for(const a of e.getAnimations({subtree:true}))a.finish()})
    const loose=await page.locator(root).evaluate(e=>[...e.querySelectorAll('button,.streak,.tomorrow')].filter(b=>{const r=b.getBoundingClientRect();return r.width&&(r.left<0||r.right>innerWidth||b.scrollWidth>b.clientWidth+1)}).map(b=>b.className+b.textContent))
    assert.deepEqual(loose,[],what+': nothing leaves the screen or is cut')
    await picture(what)
  }
  await page.clock.install({time:new Date('2027-01-06T12:00:00Z')})
  // One day done, yesterday missed: the streak goes on.
  await page.evaluate(([a])=>{localStorage.setItem('zp-games',JSON.stringify({v:1,best:{[a]:{stars:0,pay:100,plays:1}}}));dispatchEvent(new Event('zp-progress-restored'));start()},[day(4)])
  const card=page.locator('#dailyCard')
  await page.clock.runFor(80000)
  assert.equal(await card.isVisible(),false,'somebody new drives for a while first')
  await page.clock.runFor(14000)
  assert.equal(await card.isVisible(),true)
  assert.equal(await card.locator('b').textContent(),await page.evaluate(()=>today()))
  await fits('#dailyCard','1-card')
  if(!phone)assert.equal(await card.locator('button:not(:has(kbd))').count(),0,'every button shows its key')
  if(phone)await card.locator('.go').click();else await page.keyboard.press('y')
  const desk=page.locator('#gameDesk')
  assert.match(await desk.innerText(),/Днів поспіль: 1/)
  await fits('#gameDesk','2-task')
  await page.evaluate(()=>finish())
  assert.match(await desk.innerText(),/Днів поспіль: 2[\s\S]*Завтра/)
  assert.deepEqual(await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('zp-games')).best)),[day(4),day(6)])
  assert.equal(await page.evaluate(()=>toasts.length),1)
  await fits('#gameDesk','3-done')
  // A second try on the same day pays nothing.
  await page.evaluate(()=>finish())
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('zp-games')).best['day-2027-01-06'].pay),120)
  await page.evaluate(()=>{document.querySelector('#gameDesk').close();desk.open()})
  assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('daily')),true,'the day comes first in the list')
  await fits('#gameDesk','4-list')
  // Done, so the city stays silent.
  await page.evaluate(()=>{document.querySelector('#gameDesk').close();controls.paused=false;start()})
  await page.clock.runFor(120000)
  assert.equal(await card.count(),0)
  // The seventh day: the paint is the player's.
  await page.evaluate(ids=>{localStorage.setItem('zp-games',JSON.stringify({v:1,best:Object.fromEntries(ids.map(id=>[id,{stars:0,pay:100,plays:1}]))}));dispatchEvent(new Event('zp-progress-restored'));desk.daily.open()},[1,2,3,4].map(day).concat('day-2026-12-31','day-2026-12-30'))
  assert.match(await desk.innerText(),/Днів поспіль: 7[\s\S]*Коралова фарба ваша/)
  await fits('#gameDesk','5-prize')
  // Ten minutes before the evening match the city calls, and whoever says yes is signed up at the start.
  await page.evaluate(()=>{document.querySelector('#gameDesk').close();controls.paused=false})
  await page.clock.setSystemTime(new Date('2027-01-06T17:49:55Z'))
  await page.evaluate(()=>startEvening())
  const call=page.locator('#eveningCard')
  await page.clock.runFor(2000)
  assert.equal(await call.isVisible(),false)
  await page.clock.runFor(5000)
  assert.match(await call.innerText(),/Великий матч о 20:00 · 9:5/)
  if(!phone)assert.equal(await call.locator('button:not(:has(kbd)):visible').count(),0)
  await fits('#eveningCard','6-evening')
  if(phone)await call.locator('.go').click();else await page.keyboard.press('b')
  assert.match(await call.innerText(),/Ви йдете на матч/)
  await fits('#eveningCard','7-going')
  await page.evaluate(()=>desk.open())
  assert.match(await page.locator('#gameDesk .eve').innerText(),/Ви йдете/)
  await fits('#gameDesk','8-list-evening')
  await page.evaluate(()=>{document.querySelector('#gameDesk').close();controls.paused=false})
  await page.clock.runFor(60000)
  assert.equal(await call.isVisible(),false,'the card lets the player drive')
  assert.equal(await page.evaluate(()=>joins),0)
  await page.clock.runFor(430000)
  assert.equal(await call.isVisible(),true,'the last minutes are counted on the screen')
  await page.clock.runFor(90000)
  assert.equal(await page.evaluate(()=>joins),1)
  assert.equal(await call.isVisible(),false)
  // The evening pays, and a win after a lost match adds the difference.
  await page.clock.setSystemTime(new Date('2027-01-06T18:10:00Z'))
  const paid=await page.evaluate(()=>[[true,false,true],[true,true,true],[true,true,false]].map(met=>{const r={met,rows:[]};desk.daily.settle('five-online',r);return r.rows[0]?.[1]}))
  assert.deepEqual(paid,['+₴150','+₴150',undefined])
  assert.deepEqual(errors,[])
  console.log(name,'ok')
})))
