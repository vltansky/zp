import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const source=`
  import {PerspectiveCamera} from 'three'
  import {Controls} from './src/control.ts'
  import {World} from './src/geography.ts'
  import {Player} from './src/motion.ts'
  import city from './data/city.json'
  const player=new Player(new World(city))
  const models=['VAZ-2107','ВАЗ-2109','Таврія','Nexia','ЗАЗ-968М','ЗАЗ-965']
  window.uiTest=new Controls(player,{set(){},hour:12,weather:'Clear'},p=>player.place(p),()=>{},city.places[0],models,new PerspectiveCamera(),{cars:[]})
  uiTest.welcome()
`

await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,source,{hasTouch:true,viewport:{width:390,height:844}})
  assert.deepEqual(errors,[])
  const click=selector=>page.locator('#welcome '+selector).first().click()
  await click('section div:nth-child(3) button')
  await page.fill('#searchInput','Соборний 152')
  await page.locator('#searchList[data-state=hits] li').first().click()
  assert.match(await page.locator('#welcome').innerText(),/152/)
  await click('.next')
  await click('section button')
  assert.equal(await page.locator('.garage img').count(),6)
  for(const [width,height] of [[390,844],[568,320],[844,390],[1280,720]]){
    await page.setViewportSize({width,height})
    assert.ok(await page.locator('#welcome').evaluate(d=>d.scrollWidth<=d.clientWidth))
  }
  await click('.garage button:nth-child(4)')
  await page.waitForSelector('#welcome',{state:'hidden'})
  assert.deepEqual(await page.evaluate(()=>{
    const {player,atlas,trip}=uiTest
    const start=[player.drive,player.model,!!atlas.goal,trip.current().name]
    trip.visit(true,0)
    const work=trip.current().name
    trip.visit(false,10)
    player.drive=false
    ;[player.x,player.z]=atlas.goal
    document.getElementById('sit').click()
    return [...start,work,trip.current()?.action]
  }),[true,3,true,'Школа «Алеф»','Робота','sip'])
  await page.evaluate(()=>uiTest.welcome())
  // An abandoned flight must not move the player once its models arrive.
  await page.evaluate(()=>{
    uiTest.prepareFlight=()=>new Promise(resolve=>{window.finishFlight=resolve})
  })
  await click('.next')
  await click('section button:nth-child(2)')
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!uiTest.paused)
  await page.evaluate(()=>finishFlight())
  assert.equal(await page.evaluate(()=>uiTest.trip.current()?.action),'sip')
  await page.evaluate(()=>uiTest.welcome())
  await click('.next')
  await click('section button:nth-child(3)')
  assert.equal(await page.evaluate(()=>uiTest.player.drive),false)
  await page.waitForFunction(()=>!uiTest.paused)
  assert.deepEqual(errors,[])
  console.log('First trip: search, phone layouts, garage, route, kiosk and dismissal passed')
})
