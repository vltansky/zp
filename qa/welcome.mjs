import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const source=`
  import {PerspectiveCamera} from 'three'
  import {carNames} from './src/carChoice.ts'
  import {Controls} from './src/control.ts'
  import {World} from './src/geography.ts'
  import {Player} from './src/motion.ts'
  import city from './data/city.json'
  const player=new Player(new World(city))
  const models=['VAZ-2107','ВАЗ-2109','Таврія','Nexia','ЗАЗ-968М','ЗАЗ-965','Daewoo Lanos']
  window.uiTest=new Controls(player,{set(){},hour:12,weather:'Clear'},p=>player.place(p),()=>{},city.places[0],carNames(models),new PerspectiveCamera(),{cars:[]})
  window.tickTour=count=>{
    const map=uiTest.overlook
    for(let i=0;i<count&&map.active;i++){map.prepare(.1);map.frame(true);map.drawn()}
    return map.focus.toArray()
  }
  uiTest.welcome()
`

await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,source,{hasTouch:true,viewport:{width:390,height:844}})
  assert.deepEqual(errors,[])
  const first=`import {firstVisit,openingId} from './src/menu.ts';window.entry=[firstVisit,openingId]`
  for(const returning of [false,true]){
    const trial=await mount(browser,first,{query:'',init:returning?()=>{
      localStorage.setItem('zp-played','1')
      localStorage.setItem('zp-start','home')
    }:undefined})
    assert.deepEqual(await trial.page.evaluate(()=>window.entry),returning?[false,'home']:[true,'april'])
    await trial.page.close()
  }
  const click=selector=>page.locator('#welcome '+selector).first().click()
  // Everything is chosen in advance and the way out stays in view on every phone.
  for(const [width,height] of [[568,320],[320,568],[390,844],[844,390],[1280,720]]){
    await page.setViewportSize({width,height})
    assert.ok(await page.locator('#welcome').evaluate(d=>{
      const go=d.querySelector('.next').getBoundingClientRect()
      return d.scrollWidth<=d.clientWidth&&go.top>=0&&go.bottom<=innerHeight&&
        d.querySelectorAll('.garage [aria-pressed=true],.from [aria-pressed=true]').length===2
    }),width+'x'+height)
  }
  await page.fill('#welcome input','Мрія 7')
  await page.locator('#welcome input').blur()
  assert.equal(await page.inputValue('#nickname'),'Мрія 7')
  // A swear word never becomes a name, and the field says why.
  await page.fill('#welcome input','ТЦК ПИДОРАСЫ')
  await page.locator('#welcome input').blur()
  assert.deepEqual(await page.evaluate(()=>[uiTest.nick,localStorage.getItem('zp-nick')]),['',''])
  assert.equal(await page.inputValue('#welcome input'),'')
  assert.match(await page.getAttribute('#welcome input','placeholder'),/Без лайки/)
  if(process.argv[2])await page.locator('#welcome').screenshot({path:process.argv[2]})
  await page.fill('#welcome input','Мрія 7')
  await page.locator('#welcome input').blur()
  assert.equal(await page.evaluate(()=>uiTest.paused),true)
  await click('.from button:nth-child(2)')
  await click('.stops div:nth-child(3) button')
  await page.fill('#searchInput','Соборний 152')
  await page.locator('#searchList[data-state=hits] li').first().click()
  assert.match(await page.locator('#welcome').innerText(),/152/)
  assert.equal(await page.locator('.garage img').count(),11)
  await click('.garage button:nth-child(10)')
  await click('.next')
  await page.waitForSelector('#welcome',{state:'hidden'})
  assert.deepEqual(await page.evaluate(()=>{
    const {player,atlas,trip}=uiTest
    const start=[player.drive,player.model,player.borrowed?.model,!!atlas.goal,trip.current().name]
    trip.visit(true,0)
    const work=trip.current().name
    trip.visit(false,10)
    player.drive=false
    ;[player.x,player.z]=atlas.goal
    document.getElementById('sit').click()
    return [...start,work,trip.current()?.action]
  }),[true,3,6,true,'Робота','Шаурма','sip'])
  for(const [key,index,body] of [['a',7,4],['s',8,5],['d',9,6],['f',10,10],['5',3,null]]){
    await page.keyboard.press('v')
    await page.keyboard.press(key)
    assert.deepEqual(await page.evaluate(()=>[document.querySelector('#model').selectedIndex,uiTest.player.borrowed?.model??null]),[index,body])
  }
  await page.evaluate(()=>uiTest.welcome())
  // An abandoned flight must not move the player once its models arrive.
  await page.evaluate(()=>{
    uiTest.prepareFlight=()=>new Promise(resolve=>{window.finishFlight=resolve})
  })
  await click('.garage button:nth-last-child(2)')
  await click('.next')
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!uiTest.paused)
  await page.evaluate(()=>finishFlight())
  assert.equal(await page.evaluate(()=>uiTest.trip.current()?.action),'sip')
  await page.evaluate(()=>uiTest.welcome())
  await click('.from button:first-child')
  await click('.garage button:last-child')
  await click('.next')
  assert.equal(await page.evaluate(()=>uiTest.player.drive),false)
  assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('zp-start'),localStorage.getItem('zp-nick')]),['april','Мрія 7'])
  assert.ok(await page.evaluate(()=>{
    const {player}=uiTest
    const [x,z]=player.world.city.places.find(p=>p.id==='april').p
    return Math.hypot(player.x-x,player.z-z)<70
  }))
  await page.waitForFunction(()=>!uiTest.paused)
  assert.deepEqual(errors,[])
  await page.setViewportSize({width:390,height:844})
  const parked=await page.evaluate(()=>[uiTest.player.x,uiTest.player.z])
  await page.evaluate(()=>uiTest.welcome())
  await click('.tourStart')
  await page.evaluate(()=>tickTour(30))
  await page.click('.tourBar button:first-child')
  assert.deepEqual(await page.evaluate(()=>tickTour(1)),await page.evaluate(()=>tickTour(120)))
  await page.click('.tourBar button:nth-child(2)')
  assert.match(await page.innerText('.tourBar'),/Славутич/)
  await page.evaluate(()=>tickTour(1200))
  assert.deepEqual(await page.evaluate(()=>[uiTest.player.x,uiTest.player.z]),parked)
  await page.waitForFunction(()=>!uiTest.paused&&!uiTest.overlook.active)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.evaluate(()=>document.getElementById('tour').click())
  assert.deepEqual(await page.evaluate(()=>tickTour(3)),await page.evaluate(()=>tickTour(16)))
  await page.evaluate(()=>tickTour(34))
  assert.match(await page.innerText('.tourBar'),/Славутич/)
  await page.click('.tourBar button:last-child')
  await page.waitForFunction(()=>!uiTest.paused&&!uiTest.overlook.active)
  await page.evaluate(()=>document.getElementById('openMap').click())
  for(const group of ['culture','market','food']){
    await page.selectOption('#mapGroup',group)
    assert.ok(await page.locator('#list button').count()>=4)
  }
  await page.locator('#list button').filter({hasText:'Думка'}).first().click()
  await page.click('#go')
  await page.waitForFunction(()=>!uiTest.paused)
  assert.deepEqual(errors,[])
  console.log('First trip: search, phone layouts, garage, route, kiosk, tour, reduced motion and map categories passed')
})
