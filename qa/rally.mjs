// A drift contest at «Райдуга» between two real clients on a local relay:
// a desktop player calls, a phone joins, travels, reconnects, and the better score wins.
import assert from 'node:assert/strict'
import {jumpTo,launch} from './harness.mjs'
import {card,overlap,player,says,shot} from './rallyPage.mjs'
import {cityServers} from './servers.mjs'

const errors=[]
const browser=await launch(),servers=await cityServers(process.argv[2])
// A steady circle with the nose turned inwards, because this checks the event and not
// the tyres. The car has to move: the relay ignores a slide it cannot see in the positions.
const drift=(page,x,z,side)=>page.evaluate(([x,z,side])=>{
  const p=sim.player,radius=8,speed=9,from=performance.now()
  window.drifting=setInterval(()=>{
    const at=(performance.now()-from)/1000*Math.hypot(speed,side)/radius
    Object.assign(p,{x:x+radius*Math.cos(at),z:z+radius*Math.sin(at),speed,side,yaw:at+Math.PI-Math.atan2(side,speed)})
  },8)
},[x,z,side])
try{
  const a=await player(browser,servers,errors,{viewport:{width:1280,height:800}})
  const b=await player(browser,servers,errors,{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2})
  await a.bringToFront()
  await jumpTo(a,{x:565,z:1550,yaw:.9},undefined,{timeout:240000})
  await a.evaluate(()=>{
    const p=sim.player
    if(!p.drive)p.toggle('opening')
    Object.assign(p,{drive:true,x:565,z:1550,yaw:.9,speed:0,side:0})
    sim.ui.mode()
  })
  await a.waitForFunction(()=>sim.pastimes.look(sim.player)?.label==='Покликати всіх на дрифт')
  await shot(a,'0-call')
  // The relay must have the pose from the square before it accepts a start.
  await a.waitForTimeout(1500)
  await a.evaluate(()=>sim.pastimes.look(sim.player).use(0,performance.now()))
  await says(a,'Чекаємо інших')
  // The phone is far away, so the call is one short line there.
  await says(b,'Взяти участь')
  assert.ok(await card(b).evaluate(e=>e.classList.contains('line')),'a far call takes a whole card')
  await shot(b,'1-line-phone')
  assert.deepEqual(await overlap(b),[],'the line covers the chat')
  // The list of players and the map open the whole card.
  await b.evaluate(()=>sim.rally.open())
  await says(b,'Учасників: 1')
  // A fresh chat message shares the phone screen with the invitation.
  await a.keyboard.press('t')
  await a.locator('#message').fill('Привіт!')
  await a.keyboard.press('Enter')
  await b.waitForFunction(()=>document.querySelector('#phoneFeed').textContent.includes('Привіт'))
  await shot(b,'1-invitation-phone')
  assert.deepEqual(await overlap(b),[],'the invitation covers the chat')
  console.log('invited:',await card(b).innerText())
  const size=await card(b).evaluate(e=>{const r=e.getBoundingClientRect();return [r.left,r.right,innerWidth]})
  assert.ok(size[0]>=0&&size[1]<=size[2],'the card leaves the phone screen')

  await b.bringToFront()
  await b.locator('#rally .go').tap()
  await says(b,'Перенестися')
  await says(a,'Учасників: 2')
  await shot(b,'1-way-phone')
  assert.ok(await b.evaluate(()=>!!sim.ui.atlas.goal),'joining sets no route')
  assert.deepEqual(await overlap(b),[],'the card covers the route')
  // A route of the player's own stays visible next to the card.
  await a.evaluate(()=>{sim.ui.atlas.goal=[0,0]})
  await a.locator('#goal').waitFor({state:'visible'})
  await shot(a,'1-own-route')
  assert.deepEqual(await overlap(a),[],'the card covers another route')
  // A live microphone and a speaker's chip share the screen with the card. The players are
  // too far apart to hear each other, so the chip is shown by hand for the layout.
  for(const page of [a,b]){
    await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>new AudioContext().createMediaStreamDestination().stream})
    await page.bringToFront()
    await page.locator('#voiceMic').click()
    await page.locator('#voiceMic[aria-pressed=true]').waitFor()
    await page.evaluate(()=>{
      const chip=document.querySelector('#voiceSpeaker')
      chip.querySelector('span').textContent='Гість 1'
      chip.hidden=false
    })
  }
  await shot(a,'1-voice')
  assert.deepEqual(await overlap(a),[],'the card covers the voice buttons')
  await shot(b,'1-voice-phone')
  assert.deepEqual(await overlap(b),[],'the card covers the voice buttons on a phone')
  await b.setViewportSize({width:844,height:390})
  await b.waitForTimeout(300)
  await shot(b,'1-voice-landscape')
  assert.deepEqual(await overlap(b),[],'the card covers the voice buttons on a phone held sideways')
  await b.setViewportSize({width:390,height:844})
  for(const page of [a,b])await page.evaluate(()=>{
    document.querySelector('#voiceMic').click()
    document.querySelector('#voiceSpeaker').hidden=true
  })
  await a.evaluate(()=>{sim.ui.atlas.goal=undefined})
  await b.evaluate(()=>{window.old=window.citySocket;window.citySocket.close()})
  await b.waitForFunction(()=>window.citySocket!==window.old&&window.citySocket.readyState===1)
  await says(b,'Перенестися')
  console.log('joined, kept after a reconnect')
  await b.locator('#rally .go').tap()
  await b.waitForFunction(()=>sim.player.drive&&Math.hypot(sim.player.x-565,sim.player.z-1550)<90)
  await says(b,'Чекаємо інших')
  const at=page=>page.evaluate(()=>[sim.player.x,sim.player.z])
  const [p,q]=[await at(a),await at(b)]
  assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])>3,'arrivals overlap')
  await shot(a,'2-gathering')
  await shot(b,'2-gathering-phone')
  for(const width of [360,320,390]){
    await b.setViewportSize({width,height:width<350?568:844})
    await b.waitForTimeout(300)
    assert.deepEqual(await overlap(b),[],`the card covers controls in portrait at ${width} px`)
    assert.ok(await b.evaluate(()=>[...document.querySelectorAll('#rally button:not([hidden])')].every(e=>{
      const r=e.getBoundingClientRect()
      return e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
    })),`another control takes the card's taps at ${width} px`)
    await shot(b,`2-gathering-${width}`)
  }
  await b.setViewportSize({width:844,height:390})
  await b.waitForTimeout(1500)
  await shot(b,'2-gathering-landscape')
  assert.deepEqual(await overlap(b),[],'the card covers controls in landscape')
  await b.setViewportSize({width:390,height:844})

  await says(a,'Дрифтуйте ·')
  await shot(a,'3-start')
  await drift(a,552,1540,4);await drift(b,580,1560,6)
  // The road tune of free driving cannot hold a slide.
  for(const page of [a,b])await page.waitForFunction(()=>sim.player.contest)
  await says(a,'Місце: 2 з 2');await says(a,'Попереду:')
  await says(b,'Місце: 1 з 2')
  await shot(a,'4-run')
  await shot(b,'4-run-phone')
  // The run has a wide card. An invitation is the widest, so its width is measured too.
  for(const width of [1280,1440,1501,1920]){
    await a.setViewportSize({width,height:800})
    await a.waitForTimeout(300)
    assert.deepEqual(await overlap(a),[],`the card of the run covers the menu at ${width} px`)
    const [half,menu]=await a.evaluate(()=>{
      const card=document.querySelector('#rally').getBoundingClientRect(),bar=document.querySelector('#bar').getBoundingClientRect()
      return [255,card.top<bar.bottom?bar.left-innerWidth/2:Infinity]
    })
    assert.ok(half<menu,`an invitation would cover the menu at ${width} px`)
  }
  await a.setViewportSize({width:1280,height:800})
  console.log('run:',await card(a).innerText(),'|',await card(b).innerText())
  // The contest lasts its whole minute and a half.
  await says(b,'Ви перемогли!');await says(a,'Перемога:')
  await shot(a,'5-result')
  await shot(b,'5-result-phone')
  // The result is the tallest card: it has the top three and a button.
  assert.deepEqual(await overlap(a),[],'the result covers controls')
  assert.deepEqual(await overlap(b),[],'the result covers controls in portrait')
  await b.setViewportSize({width:844,height:390})
  await b.waitForTimeout(300)
  assert.deepEqual(await overlap(b),[],'the result covers controls in landscape')
  await shot(b,'5-result-landscape')
  console.log('result:',await card(a).innerText(),'|',await card(b).innerText())
  await a.bringToFront()
  await a.keyboard.press('0')
  await card(a).waitFor({state:'hidden'})
  assert.deepEqual(errors,[])
  console.log('rally passed')
}finally{await browser.close();await servers.stop()}
