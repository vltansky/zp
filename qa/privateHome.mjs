import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {bundle,mount} from './mount.mjs'

const source=`
  import {multiplayer} from './src/multiplayer.ts'
  import {PerspectiveCamera} from 'three'
  import {carNames} from './src/carChoice.ts'
  import {Controls} from './src/control.ts'
  import {World} from './src/geography.ts'
  import {Player} from './src/motion.ts'
  import city from './data/city.json'
  const player=new Player(new World(city))
  const models=['VAZ-2107','ВАЗ-2109','Таврія','Nexia','ЗАЗ-968М','ЗАЗ-965','Daewoo Lanos']
  window.uiTest=new Controls(player,{set(){},hour:12,weather:'Clear'},p=>player.place(p),()=>{},city.places[0],carNames(models),new PerspectiveCamera(),{cars:[]})
  player.place(city.places.find(p=>p.id==='april'))
  window.session=multiplayer(uiTest,{follow(){},guests(){},forget(){}},{add(){}},new PerspectiveCamera(),[])
  document.querySelector('#menuBtn').click()
  document.querySelector('#tab-places').click()
`
await withBrowser(async browser=>{
  const context=await browser.newContext({viewport:{width:1160,height:770}})
  const {page,errors}=await mount(context,source,{query:''})
  page.setDefaultTimeout(4500)
  const click=id=>page.locator('#'+id).click()
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('zp-home')))
  await click('homeHere')
  await click('homeCancel')
  assert.equal(await saved(),null)
  await click('homeHere')
  await click('homeSave')
  const first=await saved()
  assert.deepEqual(Object.keys(first),['p','target'])
  await click('openMap')
  await click('homeMap')
  await click('homeSave')
  assert.notDeepEqual((await saved()).p,first.p)
  await page.keyboard.press('Escape')
  await click('homeSearch')
  await page.locator('#searchInput').fill('Соборний 152')
  await page.locator('#searchList li:has(b)').first().click()
  await click('homeSave')
  const {p}=await saved()
  assert.notDeepEqual(p,first.p)
  await page.evaluate(()=>uiTest.player.place(uiTest.player.world.city.places[0]))
  const peer=await page.context().newPage()
  await peer.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}))
  await peer.goto('http://localhost/zp/')
  await peer.addScriptTag({content:await bundle(`
    import {cityTabs} from './src/cityTabs.ts'
    const tabs=cityTabs(event=>{
      if(event.type!=='pose')return
      window.seen=event
      const {name,...pose}=event
      tabs.pose({...pose,x:pose.x+3})
    })
  `)})
  await click('goHome')
  const result=await page.evaluate(()=>{
    const {x,z}=uiTest.player
    return {x,z,hash:location.hash,open:document.querySelector('#settings').open}
  })
  assert.ok(Math.hypot(result.x-p[0],result.z-p[1])<=120)
  // The peer sees the ordinary live pose, never the saved pin or a home label.
  await page.evaluate(()=>window.session.frame(.1,performance.now(),false,false))
  await peer.waitForFunction(()=>window.seen)
  const seen=await peer.evaluate(()=>window.seen)
  assert.ok(Math.hypot(seen.x-result.x,seen.z-result.z)<1)
  assert.ok(!('home' in seen)&&!('target' in seen)&&!('label' in seen))
  await page.waitForFunction(()=>uiTest.others().length===1)
  await peer.close()
  assert.equal(result.hash,'')
  assert.equal(result.open,false)
  await page.evaluate(()=>{document.querySelector('#menuBtn').click();document.querySelector('#tab-places').click()})
  await click('homeClear')
  await click('homeSave')
  assert.equal(await saved(),null)
  assert.deepEqual(errors,[])
  console.log('Private home selection, return and clear passed')
})
