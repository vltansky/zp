import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const source=`
  import {privateArrival} from './src/homePrivacy.ts'
  window.arrival=()=>privateArrival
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
  document.querySelector('#menuBtn').click()
  document.querySelector('#tab-places').click()
`
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,source,{viewport:{width:1160,height:770}})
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
  await click('goHome')
  const result=await page.evaluate(()=>{
    const {x,z}=uiTest.player
    const privateArrival=window.arrival()
    return {x,z,privateArrival,hash:location.hash,open:document.querySelector('#settings').open}
  })
  assert.ok(Math.hypot(result.x-p[0],result.z-p[1])<=120)
  assert.ok(result.privateArrival)
  assert.equal(result.hash,'')
  assert.equal(result.open,false)
  await page.evaluate(()=>{document.querySelector('#menuBtn').click();document.querySelector('#tab-places').click()})
  await click('homeClear')
  await click('homeSave')
  assert.equal(await saved(),null)
  assert.deepEqual(errors,[])
  console.log('Private home selection, return and clear passed')
})
