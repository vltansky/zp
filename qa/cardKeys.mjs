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
  console.log('card keys passed')
})
