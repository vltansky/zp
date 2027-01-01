import assert from 'node:assert/strict'
import {useTestMicrophone} from './testMicrophone.mjs'
import {launch} from './harness.mjs'
import {chatShell,mount} from './mount.mjs'

// The terms of use are asked once, before the first chat message, microphone or
// change request. Usage: node qa/playerTerms.mjs [screenshot folder]
const shots=process.argv[2]
const source=`
  import {addWords,english} from './src/i18n.ts'
  import words from './src/en.ts'
  if(english)addWords(words)
  import {PerspectiveCamera} from 'three'
  import {Controls} from './src/control.ts'
  import {cityChat} from './src/cityChat.ts'
  import {voiceChat} from './src/voiceChat.ts'
  import {menuReady} from './src/menu.ts'
  import {carNames} from './src/carChoice.ts'
  import {changeRequestPanel} from './src/changeRequestPanel.ts'
  const place={id:'test',name:'Запоріжжя',p:[0,0]}
  const world={cells:new Map(),city:{bounds:[0,0,100,100],places:[place],buildings:[]},street:()=>({edge:{r:{name:'вулиця Правди'}}})}
  const player={drive:true,model:0,x:0,y:0,z:0,yaw:0,world}
  window.controls=new Controls(player,{set(){},weather:'Clear'},()=>{},()=>{},place,carNames(['Таврія']),new PerspectiveCamera(),{})
  window.sent=[]
  cityChat(controls,text=>sent.push(text),()=>{}).status({status:'Онлайн · 2 гравці',action:'У соло',tone:'online',online:true,name:'Гість'},true)
  window.asked=0
  const media=navigator.mediaDevices,capture=media.getUserMedia.bind(media)
  media.getUserMedia=want=>{asked++;return capture(want)}
  const voice=voiceChat(controls,new PerspectiveCamera(),new Map(),new Set(),name=>name,()=>{},()=>true)
  Object.assign(window,{voice})
  changeRequestPanel(controls,['Таврія'],()=>document.getElementById('game'))
  menuReady()
`
const browser=await launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
const open=async(options={})=>{
  const {page,errors,reload}=await mount(browser,source,{terms:false,init:useTestMicrophone,...options})
  const terms=page.locator('#playerTerms')
  return {page,errors,reload,terms,yes:terms.locator('.yes'),no:terms.locator('.no'),
    stored:()=>page.evaluate(()=>localStorage.getItem('zp-terms')),
    state:()=>page.evaluate(()=>({paused:controls.paused,writing:!!document.querySelector('#cityChat.writing'),form:!!document.querySelector('#changeRequest')?.open}))}
}
try{
  for(const phone of [false,true]){
    const name=phone?'phone':'desktop'
    const {page,errors,reload,terms,yes,no,stored,state}=await open(phone?{viewport:{width:390,height:844},hasTouch:true,query:'qa&touch=1'}:{viewport:{width:1280,height:720}})
    const write=()=>phone?page.locator('#barChat').tap():page.keyboard.press('t')
    const before=await state()
    assert.equal(await terms.count(),0,'nothing is asked at the start')

    // A refusal leaves the game as it was, and the next attempt asks again.
    await write()
    await terms.waitFor()
    assert.equal((await state()).paused,true)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    assert.deepEqual([await page.evaluate(()=>document.activeElement.id),await stored()],['playerTerms',null],'a game key does not answer')
    const box=await terms.boundingBox(),view=page.viewportSize()
    assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=view.width&&box.y+box.height<=view.height,'the question fits '+name)
    assert.equal(await terms.locator('a').getAttribute('href'),'https://www.vltansky.com/zp/terms/')
    if(shots)await page.screenshot({path:`${shots}/terms-${name}.png`})
    await no.click()
    assert.deepEqual(await state(),before)
    assert.equal(await stored(),null)
    if(!phone){
      await write()
      await terms.waitFor()
      await page.keyboard.press('Escape')
      assert.deepEqual([await terms.count(),await stored(),await state()],[0,null,before],'Escape refuses')
    }

    // The same question stands before a request for changes.
    await page.evaluate(()=>document.getElementById('requestHud').click())
    await terms.waitFor()
    assert.equal((await state()).form,false)
    await no.click()

    // Accepting goes straight on to what the player wanted.
    await write()
    await yes.click()
    assert.deepEqual([await terms.count(),await stored(),(await state()).writing],[0,'1',true])
    await page.locator('#message').fill('Привіт')
    await page.keyboard.press('Enter')
    assert.deepEqual(await page.evaluate(()=>sent),['Привіт'])
    await reload()
    await page.evaluate(()=>document.getElementById('requestHud').click())
    assert.deepEqual([await terms.count(),(await state()).form],[0,true],'one answer covers the rest and survives a reload')
    assert.deepEqual(errors,[])
    await page.close()
  }

  // The microphone is not requested until the terms are accepted.
  {
    const {page,errors,terms,yes,no}=await open({html:chatShell})
    await page.evaluate(()=>{
      const socket=new EventTarget()
      Object.assign(socket,{readyState:1,bufferedAmount:0,send(){}})
      voice.connect(socket,true,'city')
    })
    const mic=page.locator('#voiceMic')
    await mic.click()
    await terms.waitFor()
    await no.click()
    assert.deepEqual(await page.evaluate(()=>[asked,document.getElementById('voiceMic').getAttribute('aria-pressed')]),[0,'false'])
    await mic.click()
    await yes.click()
    await page.locator('#voiceMic[aria-pressed=true]').waitFor()
    assert.equal(await page.evaluate(()=>asked),1)
    assert.deepEqual(errors,[])
    await page.close()
  }

  // In English, on a low screen.
  {
    const {page,terms,yes}=await open({viewport:{width:740,height:360},hasTouch:true,query:'qa&touch=1',html:'<html lang="en">'+chatShell+'</html>'})
    await page.evaluate(()=>document.getElementById('requestHud').click())
    await terms.waitFor()
    assert.equal(await yes.textContent(),'Accept terms')
    const button=await yes.boundingBox()
    assert.ok(button.y+button.height<=360,'the answer is in sight without scrolling')
    if(shots)await page.screenshot({path:shots+'/terms-low.png'})
    await page.close()
  }
}finally{await browser.close()}
console.log('ok')
