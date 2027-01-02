// Cards over the running game answer to the keys drawn on them: no click anywhere.
import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {chatShell,mount} from './mount.mjs'

await withBrowser(async browser=>{
  const html=chatShell.replace('<div id="news">','<button id="goal" hidden></button><div id="news">')
  const source=`
    import {spotlight} from './src/games/spotlight.ts'
    window.chosen=[]
    window.offerGames=touch=>spotlight(touch,()=>true,()=>chosen.push('gold'),()=>chosen.push('games'))
    import {controlsGuide} from './src/controlsGuide.ts'
    import {matchGuide} from './src/discover/matchGuide.ts'
    import {matchStand} from './src/matchday/guide.ts'
    import {arenaCampus,arenaLevel} from './src/arenaPlan.ts'
    import {keyCap} from './src/cardKeys.ts'
    import {voiceControls} from './src/voiceControls.ts'
    const player={x:matchStand[0],z:matchStand[1],y:arenaLevel+3,drive:false,world:{city:{campuses:[{id:arenaCampus}]}}}
    window.went=[];window.cleared=0
    const goal=document.getElementById('goal')
    goal.innerHTML='350 м '+keyCap('Backspace',false);goal.onclick=()=>{cleared++;goal.hidden=true}
    const guide=matchGuide({player,touch:false,atlas:{render(){}},toast(){},arrive:(p,label,then)=>{went.push(p);then()}})
    const frame=()=>guide.frame(.3,true)
    window.frame=frame;frame()
    setInterval(frame,300)
    controlsGuide({touch:false,paused:false})
    window.changed=[]
    window.voice=voiceControls(false,n=>n,new Set(),(n,report)=>changed.push([n,report]))
  `
  const {page,errors}=await mount(browser,source,{query:'qa&matchday',html})
  const arrival=page.locator('#matchArrival'),guide=page.locator('#controlsGuide'),chip=page.locator('#matchGuideChip')
  await arrival.waitFor()
  await page.waitForTimeout(1600)
  assert.equal(await guide.isVisible(),false,'the guide waits for the stadium card')
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/1-match.png'})
  await page.keyboard.press('b')
  assert.equal(await page.evaluate(()=>went.length),1,'B goes to the ball')
  // Cards close first, even while the player runs with Shift. The mark stays.
  await page.evaluate(()=>{document.getElementById('goal').hidden=false})
  await page.keyboard.down('Shift')
  await page.keyboard.press('Backspace')
  await page.keyboard.up('Shift')
  assert.equal(await arrival.isVisible(),false)
  assert.equal(await page.evaluate(()=>cleared),0)
  await guide.waitFor({timeout:4000})
  await page.evaluate(()=>frame())
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/2-guide.png'})
  await page.keyboard.press('Backspace')
  assert.equal(await guide.isVisible(),false)
  assert.equal(await page.evaluate(()=>cleared),0)
  await page.keyboard.press('Backspace')
  assert.equal(await page.evaluate(()=>cleared),1,'then the key clears the mark')
  await chip.waitFor()
  await page.keyboard.press('b')
  await arrival.waitFor()
  await page.keyboard.press('Backspace')

  await page.evaluate(()=>{
    voice.render(true,true,false,false)
    for(const n of ['Оля','Ігор'])voice.heard(n,performance.now())
    voice.active([{name:'Оля',metres:12}],performance.now())
  })
  await page.keyboard.press(']')
  assert.equal(await page.locator('#voicePeople').isVisible(),true)
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/3-voices.png'})
  await page.keyboard.press('3')
  assert.deepEqual(await page.evaluate(()=>changed),[['Ігор',false]])
  await page.keyboard.press(']')
  await page.keyboard.press('Backspace')
  assert.equal(await page.locator('#voicePeople').isVisible(),false)
  await page.evaluate(()=>{voice.dismiss.onclick=()=>voice.hideHint();voice.showHint()})
  await page.waitForTimeout(350) // The card fades in from nothing, and an unseen cap has no key.
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/4-hint.png'})
  await page.keyboard.press('Backspace')
  assert.equal(await page.locator('#voiceHint').isVisible(),false)
  const featured=page.locator('#goldSpot')
  await page.evaluate(()=>{offerGames(false)})
  await featured.waitFor({timeout:5000})
  await page.keyboard.press('Shift+6')
  assert.deepEqual(await page.evaluate(()=>chosen),[])
  await page.keyboard.press('6')
  assert.equal(await featured.count(),0)
  await page.evaluate(()=>{offerGames(false)})
  await featured.waitFor({timeout:5000})
  await page.keyboard.press('j')
  await page.evaluate(()=>{offerGames(true)})
  await featured.waitFor({timeout:5000})
  assert.equal(await page.locator('#gameSpotlight kbd').count(),0)
  await featured.click()
  assert.deepEqual(await page.evaluate(()=>chosen),['gold','games','gold'])
  assert.deepEqual(errors,[])
  await page.close()
  await mapCard(browser)
  console.log('card keys passed')
})

// The match card over the city map: keys on every button, and it leaves by itself.
async function mapCard(browser){
  const source=`
    import {matchGuide} from './src/discover/matchGuide.ts'
    import {arenaCampus} from './src/arenaPlan.ts'
    const dialog=document.createElement('dialog')
    dialog.id='overlook'
    dialog.innerHTML='<button id="fireworkTravel">Go <kbd>F</kbd></button>'
    document.body.append(dialog)
    const touch=new URLSearchParams(location.search).has('touch')
    document.body.classList.toggle('touchUi',touch)
    window.went=[];window.steps=sent
    const player={x:0,z:0,y:0,drive:false,world:{city:{campuses:[{id:arenaCampus}]}}}
    matchGuide({player,touch,atlas:{render(){}},toast(){},overlook:{dialog,leave(){dialog.close()}},
      arrive:(p,label,then)=>{went.push(p);then()}})
    window.openMap=()=>dialog.showModal()
    window.closeMap=()=>dialog.close()
    openMap()
  `.replace('import {matchGuide}',"import {sent} from './src/telemetry.ts'\n    import {matchGuide}")
  const telemetry='export const sent=[];export const telemetry={used:(a,b)=>sent.push(a+":"+b)}'
  const steps=page=>page.evaluate(()=>window.steps)
  const open=(extra={},query='qa&matchday')=>mount(browser,source,{query,telemetry,...extra})
  const keys=async()=>{
    const {page,errors}=await open(),card=page.locator('#matchOverlook')
    await card.waitFor()
    assert.deepEqual(await card.locator('kbd').allTextContents(),['⌫','1','2','3'])
    const [ink,paper]=await card.locator('.primary').evaluate(e=>[getComputedStyle(e).color,getComputedStyle(e).backgroundColor])
    assert.notEqual(paper,await card.locator('.actions button').nth(1).evaluate(e=>getComputedStyle(e).backgroundColor),'the main button stands out: '+ink+' on '+paper)
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/5-map.png',clip:{x:400,y:0,width:480,height:220}})
    await page.keyboard.press('Backspace')
    assert.equal(await card.isVisible(),false)
    await page.evaluate(()=>{closeMap();openMap()})
    await page.waitForTimeout(700)
    assert.equal(await card.isVisible(),false,'closed for this match')
    assert.deepEqual(await steps(page),['match-map:shown','match-map:close'])
    await page.evaluate(()=>closeMap())
    assert.deepEqual(errors,[])
    await page.close()
  }
  const travel=async()=>{
    const {page}=await open()
    await page.locator('#matchOverlook').waitFor()
    await page.keyboard.press('2')
    assert.equal(await page.evaluate(()=>went.length),1,'2 goes to the ball')
    await page.close()
  }
  const timeout=async()=>{
    const {page}=await open(),card=page.locator('#matchOverlook')
    await card.waitFor()
    await page.waitForTimeout(3000)
    assert.equal(await card.isVisible(),true,'there is time to read it')
    await card.waitFor({state:'hidden',timeout:25000})
    assert.deepEqual(await steps(page),['match-map:shown','match-map:timeout'])
    await page.close()
  }
  const phone=async()=>{
    const {page}=await open({viewport:{width:390,height:844},hasTouch:true},'qa&matchday&touch=1'),card=page.locator('#matchOverlook')
    await card.waitFor()
    assert.equal(await card.locator('kbd').count(),0)
    const box=await card.locator('.dismiss').boundingBox()
    assert.ok(box.width>=44&&box.height>=44,'the cross fits a finger')
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/6-map-phone.png',clip:{x:0,y:0,width:390,height:260}})
    await card.locator('.dismiss').tap()
    assert.equal(await card.isVisible(),false)
    await page.close()
  }
  await Promise.all([keys(),travel(),timeout(),phone()])
}
