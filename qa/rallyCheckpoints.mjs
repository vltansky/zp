// Checkpoints between two real clients on a local relay: a desktop player calls the whole
// city from the list of games, a phone joins from the map, and each checkpoint goes to one of them.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {jumpTo,launch} from './harness.mjs'
import {card,overlap,player,says,shot} from './rallyPage.mjs'
import {cityServers} from './servers.mjs'

const errors=[],browser=await launch(),servers=await cityServers(process.argv[2])
const state=page=>page.evaluate(()=>{const s=sim.rally.state;return {mine:sim.rally.mine,rank:s?.rank,left:sim.rally.course?.points.length}})
// Both ends of a run through a checkpoint, along its road. It counts from seven metres, so the car starts further away.
const {roads}=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
function along([x,z]){
  let best=Infinity,u=[1,0]
  for(const {p} of roads)for(let i=1;i<p.length;i++){
    const [a,b]=[p[i-1],p[i]],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1
    const t=Math.max(0,Math.min(l,((x-a[0])*dx+(z-a[1])*dz)/l)),far=Math.hypot(a[0]+dx/l*t-x,a[1]+dz/l*t-z)
    if(far<best){best=far;u=[dx/l,dz/l]}
  }
  return {from:{x:x-u[0]*30,z:z-u[1]*30,yaw:Math.atan2(u[0],-u[1])},to:[x+u[0]*14,z+u[1]*14]}
}
const drive=page=>page.evaluate(()=>{
  const p=sim.player
  if(!p.drive)p.toggle('opening')
  p.drive=true;sim.ui.mode()
})
// Moves the car at 20 m/s: this checks the event and not the steering.
const sweep=(page,path)=>page.evaluate(path=>new Promise(done=>{
  const p=sim.player
  if(!p.drive)p.toggle('opening')
  p.drive=true;sim.ui.mode()
  let i=0,last=performance.now()
  const timer=setInterval(()=>{
    const now=performance.now();let step=Math.min(.1,(now-last)/1000)*20;last=now
    while(step>0&&i<path.length){
      const [x,z]=path[i],d=Math.hypot(x-p.x,z-p.z)
      if(d<=step){p.x=x;p.z=z;step-=d;i++}else{p.x+=(x-p.x)/d*step;p.z+=(z-p.z)/d*step;p.yaw=Math.atan2(x-p.x,p.z-z);step=0}
    }
    p.y=p.world.ground(p.x,p.z,p.y)
    if(i>=path.length){clearInterval(timer);done()}
  },16)
}),path)
try{
  const a=await player(browser,servers,errors,{viewport:{width:1280,height:800}})
  const b=await player(browser,servers,errors,{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2})
  await a.bringToFront()
  await a.evaluate(()=>sim.ui.openGames())
  await a.locator('.rallyStart').waitFor({state:'visible'})
  await shot(a,'c0-list')
  await a.locator('.rallyStart').click()
  await says(a,'Чекпойнти')
  await says(b,'Взяти участь')
  await shot(b,'c1-line-phone')
  assert.deepEqual(await overlap(b),[],'the line covers the chat')
  // Hidden once, the call stays on the map, and the map opens the whole card.
  await b.locator('#rally button').last().tap()
  await card(b).waitFor({state:'hidden'})
  assert.ok(await b.evaluate(()=>{const m=sim.ui.atlas.rally().mark;return sim.ui.atlas.event(m)?.title.includes('Чекпойнти')}),'no marker on the map')
  await b.evaluate(()=>sim.rally.open())
  await says(b,'Взяти участь')
  // A notice about a find nearby comes at its own time, so the check brings one.
  await b.evaluate(()=>{const f=document.querySelector('#found');f.innerHTML='<span><small>Поруч</small><b>Суперкубок України 2010 · Шахтар – Таврія</b></span>';f.hidden=false})
  await shot(b,'c1-card-phone')
  assert.deepEqual(await overlap(b),[],'the card covers the chat')
  await b.locator('#rally .go').tap()
  await says(b,'Учасників: 2')
  await says(a,'Учасників: 2')
  // Three checkpoints for the computer and one for the phone, the nearest to the centre of the city.
  const list=await a.evaluate(()=>[...sim.rally.course.points].sort((p,q)=>Math.hypot(...p)-Math.hypot(...q)).slice(0,4))
  const through=async(page,spot)=>{
    await jumpTo(page,along(spot).from,undefined,{timeout:240000})
    await sweep(page,[along(spot).to])
  }
  await a.bringToFront()
  await jumpTo(a,along(list[0]).from,undefined,{timeout:240000})
  await says(a,'Ваші: 0')
  await a.waitForFunction(()=>sim.rally.links.checkpoints.drawn>0)
  await drive(a)
  await a.waitForTimeout(1500)
  assert.deepEqual(await overlap(a),[],'the run covers controls')
  await shot(a,'c2-checkpoint')
  await a.keyboard.down('Tab')
  await a.locator('#roomRally').waitFor({state:'visible'})
  await shot(a,'c2-players')
  await a.keyboard.up('Tab')
  const all=(await state(a)).left
  for(const spot of list.slice(0,3))await through(a,spot)
  await says(a,'Місце: 1 з 2')
  const mine=await state(a)
  assert.deepEqual([mine.mine,mine.rank,mine.left],[3,1,all-3])
  await says(b,'Попереду:')
  assert.equal((await state(b)).left,mine.left,'the phone still shows a taken checkpoint')
  await shot(a,'c3-collected')
  await b.bringToFront()
  await jumpTo(b,along(list[3]).from,undefined,{timeout:240000})
  await b.waitForFunction(()=>sim.rally.links.checkpoints.drawn>0)
  await drive(b)
  await b.waitForTimeout(1500)
  await shot(b,'c3-checkpoint-phone')
  assert.deepEqual(await overlap(b),[],'the run covers controls')
  await sweep(b,[along(list[3]).to])
  await says(b,'Місце: 2 з 2')
  await shot(b,'c3-run-phone')
  assert.deepEqual(await overlap(b),[],'the standings cover controls')
  const both=await state(b)
  assert.deepEqual([both.mine,both.rank,both.left],[1,2,all-4])
  await b.evaluate(()=>{window.old=window.citySocket;window.citySocket.close()})
  await b.waitForFunction(()=>window.citySocket!==window.old&&window.citySocket.readyState===1)
  await b.waitForFunction(n=>sim.rally.mine===n,both.mine)
  // The dots spread over the city, so the whole map is a fair test of the dots.
  await a.bringToFront()
  await a.evaluate(()=>document.getElementById('openMap').click())
  await a.waitForTimeout(800)
  await shot(a,'c4-map')
  await a.keyboard.press('Escape')
  // Five minutes are too long to wait for, and the relay test covers the end. This is only its look.
  for(const page of [a,b])await page.evaluate(()=>{
    const r=sim.rally,s=r.state
    r.receive({...s,mine:r.mine,over:r.now(),top:[s.lead,['Гість 9',1]]})
  })
  await says(a,'Ви перемогли!');await says(b,'Перемога:')
  await a.waitForTimeout(500)
  await shot(a,'c5-result')
  await b.bringToFront()
  await shot(b,'c5-result-phone')
  for(const page of [a,b])assert.deepEqual(await overlap(page),[],'the result covers controls')
  assert.deepEqual(errors,[])
  console.log('checkpoints passed',JSON.stringify(both))
}finally{await browser.close();await servers.stop()}
