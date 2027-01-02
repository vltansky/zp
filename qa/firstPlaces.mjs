import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {shot,withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// The first tasks: find your home, then your school, say whether they look right, and I.
// Usage: node qa/firstPlaces.mjs [screenshot folder]. The trip itself needs streets, so it is stood in for here.
const dir=process.argv[2]
const html=(await readFile('index.html','utf8')).match(/<meta name="viewport"[^>]*>/)[0]+'<canvas id="game"></canvas><div id="ui"></div>'
const source=`
  import {PerspectiveCamera} from 'three'
  import {Controls} from './src/control.ts'
  import {menuReady} from './src/menu.ts'
  import {changeRequestPanel} from './src/changeRequestPanel.ts'
  import {firstPlaces} from './src/firstPlaces.ts'
  import {createDesk} from './src/games/index.ts'
  const place={id:'test',name:'Запоріжжя',p:[0,0]}
  const world={cells:new Map(),near:()=>({walls:[]}),wet:()=>true,wall:()=>true,ground:()=>0,city:{bounds:[0,0,100,100],places:[place],buildings:[]},street:()=>({edge:{r:{name:'вулиця Правди'}}})}
  const player={drive:true,model:0,x:74.8,z:-111.18,yaw:Math.PI/2,world}
  window.controls=new Controls(player,{set(){},weather:'Clear'},()=>{},()=>{},place,['Таврія'],new PerspectiveCamera(),{})
  changeRequestPanel(controls,['Таврія'])
  menuReady()
  controls.mode()
  const root=document.getElementById('ui')
  window.desk=createDesk({root,touch:controls.touch,hold(){},restoreWeather(){},finds(){},player,world})
  window.start=()=>firstPlaces(controls)
`
await withBrowser(async browser=>{
  for(const phone of [false,true]){
    const {page,errors}=await mount(browser,source,{html,query:'qa&first&requests=https://requests.example'+(phone?'&touch=1':''),
      viewport:phone?{width:360,height:780}:{width:1280,height:800},...(phone?{isMobile:true,hasTouch:true}:{})})
    await page.clock.install()
    await page.evaluate(()=>start())
    const card=page.locator('#firstPlaces'),title=card.locator('b').first()
    const says=text=>page.waitForFunction(t=>document.querySelector('#firstPlaces b')?.textContent===t&&!document.querySelector('#firstPlaces').hidden,text,{timeout:5000})
    const fits=async name=>{
      await card.evaluate(e=>{for(const a of e.getAnimations())a.finish()})
      const loose=await card.evaluate(e=>[e,...e.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.left<0||r.right>innerWidth||b.scrollWidth>b.clientWidth+1||b.tagName==='BUTTON'&&r.height<43.5}).map(b=>b.className))
      assert.deepEqual(loose,[],name+': inside the screen, 44 px, no cut words')
      if(!phone)assert.equal(await card.locator('button:not(:has(kbd))').count(),0,name+': every button shows its key')
      if(dir)await shot(page,dir,(phone?'phone':'desktop')+'-'+name)
    }
    const press=async(key,selector)=>phone?card.locator(selector).click():page.keyboard.press(key)
    await page.clock.runFor(9000)
    assert.equal(await card.isVisible(),false,'not in the first seconds')
    await page.clock.runFor(6000)
    await says('Знайдіть свій дім');await fits('1-home')
    await press('y','.go')
    assert.equal(await page.locator('#search').evaluate(e=>e.open),true)
    assert.equal(await page.locator('#searchInput').getAttribute('placeholder'),'Ваша вулиця й номер будинку')
    // Closed without a choice: the task is still there, and a later search is the player's own.
    await page.keyboard.press('Escape')
    await page.evaluate(()=>{document.querySelector('#search').close()})
    await page.waitForFunction(()=>document.querySelector('#searchInput').placeholder.startsWith('Адреса'))
    await page.evaluate(()=>controls.quest.arrived([50,50]))
    assert.equal(await title.textContent(),'Знайдіть свій дім')
    const arrive=()=>page.evaluate(()=>{document.querySelector('#search').close();controls.paused=false;controls.quest.arrived([50,50])})
    await press('y','.go');await arrive()
    await says('Схоже на ваш дім?');await fits('2-ask')
    // I opens the usual form. Closing it leaves the question, sending answers it.
    await press('i','.tell')
    assert.equal(await page.locator('#changeRequest').evaluate(e=>e.open),true)
    await page.keyboard.press('Escape')
    await says('Схоже на ваш дім?')
    await page.evaluate(()=>dispatchEvent(new Event('zp-request-sent')))
    await says('Знайдіть свою школу чи університет');await fits('3-school')
    await press('y','.go');await arrive()
    await says('Схоже на вашу школу чи університет?');await fits('4-ask')
    await press('y','.yes')
    await says('Готово! Так гравці й будують це місто');await fits('5-done')
    await page.clock.runFor(16000)
    assert.equal(await card.isVisible(),false,'the last words leave')
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('zp-first-places'))),{step:2})
    await page.evaluate(()=>desk.open())
    assert.equal(await page.locator('#gameDesk .firstPlaces').count(),0,'done tasks leave the list')
    assert.deepEqual(errors,[])

    // A closed card stays away, the list keeps the task.
    await page.evaluate(()=>{localStorage.setItem('zp-first-places','{"step":1,"off":true}');document.querySelector('#firstPlaces').remove();document.querySelector('#gameDesk').close();start()})
    await page.clock.runFor(60000)
    assert.equal(await card.isVisible(),false)
    await page.evaluate(()=>desk.open())
    if(dir)await shot(page,dir,(phone?'phone':'desktop')+'-6-list')
    await page.locator('#gameDesk .firstPlaces').click()
    assert.equal(await page.locator('#search').evaluate(e=>e.open),true)
    await page.close()
    console.log(phone?'phone':'desktop','first places passed')
  }
})
