import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {stations} from '../src/radioStations.ts'
import cameras from './cameras.json' with {type:'json'}
import {launch,freshStandalone,patience} from './harness.mjs'

// Rebuild before hashing, so the digest guards the exact file under test.
const file=pathToFileURL(await freshStandalone())
const output=new URL('../dist/validation/',import.meta.url)
await mkdir(output,{recursive:true})
const hash=async()=>createHash('sha256').update(await readFile(file)).digest('hex')
const viewport={width:390,height:844}
// Opened without ?qa, as a player would, in a touch context: only the launch is shared.
const browser=await launch()
const context=await browser.newContext({viewport,hasTouch:true,isMobile:true,offline:true,deviceScaleFactor:1})
const result={sha256:await hash(),browser:browser.version(),viewport,httpRequests:[],errors:[]}
context.on('request',request=>{
  const url=new URL(request.url())
  if(/^https?:$/.test(url.protocol))result.httpRequests.push(url.origin)
})
const page=await context.newPage()
page.setDefaultTimeout(patience)
page.on('pageerror',e=>result.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text())})
const tap=selector=>page.locator(selector).tap()
const text=selector=>page.locator(selector).innerText()
const here=async name=>{
  await page.waitForFunction(name=>document.querySelector('#name').innerText===name,name)
  return text('#name')
}
try{
  // Use the local file exactly as opened by the player. All observations
  // come from browser events, visible UI or the displayed map canvas.
  file.search='menu'
  await page.goto(file.href)
  assert.equal(page.url(),file.href)
  await page.locator('#loading').waitFor({state:'detached'})
  assert.equal(await text('#playCity'),'ГРАТИ')
  assert.equal(await page.locator('html').getAttribute('lang'),'uk')
  const mute=page.locator('#theme')
  if(await mute.getAttribute('aria-pressed')==='true')await tap('#theme')
  assert.equal(await mute.getAttribute('aria-label'),'Вимкнути звук')
  await tap('#theme')
  assert.equal(await mute.getAttribute('aria-label'),'Увімкнути звук')
  // The title offers only entry, the change request and the GitHub link.
  assert.equal(await page.locator('#cityMenu .choices button').count(),2)
  assert.equal(await page.locator('#cityCode').getAttribute('href'),'https://github.com/vltansky/zp')
  await tap('#playCity')
  await page.locator('#cityMenu').waitFor({state:'hidden'})
  assert.equal(await mute.getAttribute('aria-pressed'),'true')
  await tap('#menuBtn')
  await tap('#tab-transport')
  // Four of the game's own stations play without a network.
  const choices=await page.locator('#station option').evaluateAll(opts=>opts.map(o=>o.value))
  assert.equal(new Set(choices).size,choices.length)
  assert.deepEqual(choices.filter(id=>!id.startsWith('live-')),stations.map(s=>s.id))
  assert.equal(stations.length,4)
  // Match the live menu by id and order, including the six stations added after launch.
  const radio=await readFile(new URL('../src/radio.ts',import.meta.url),'utf8')
  const live=[...radio.matchAll(/^ {2}\['(live-\d+)'/gm)].map(m=>m[1])
  assert.ok(live.length>0)
  assert.deepEqual(choices.filter(id=>id.startsWith('live-')),live)
  assert.equal(await text('#radioStatus'),'Вимкнути радіо')
  await tap('#music')
  assert.equal(await text('#radioStatus'),'Увімкнути радіо')
  await tap('#music')
  // An upright phone goes from one section to another through the list.
  if(await page.locator('#menuBack').isVisible())await tap('#menuBack')
  await tap('#tab-settings')
  await tap('#theme')
  assert.equal(await mute.getAttribute('aria-pressed'),'false')
  await tap('#closeMenu')
  Object.assign(result,await page.evaluate(()=>({
    offline:!navigator.onLine,coarsePointer:matchMedia('(pointer:coarse)').matches,
    controls:Array.from(document.querySelectorAll('#pad button,#base')).filter(b=>{
      const {x,y,width,height}=b.getBoundingClientRect()
      return document.elementFromPoint(x+width/2,y+height/2)?.closest('button,#base')===b
    }).map(b=>b.getAttribute('aria-label')||b.id)
  })))
  assert.ok(result.offline&&result.coarsePointer)
  assert.deepEqual(result.controls,['base','Назад — тримайте «Гальмо»','Нітро'])
  result.start=await here('Вулиця 12 Квітня')
  await page.screenshot({path:fileURLToPath(new URL('touch.png',output))})
  assert.match(await text('#mode'),/Вийти/)
  const session=await context.newCDPSession(page)
  const stick=await page.locator('#base').boundingBox()
  const point={x:stick.x+stick.width/2,y:stick.y+stick.height/2}
  // A touch tap is too short to test acceleration. Hold the stick forward
  // until the visible speedometer changes and release even if the wait fails.
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
  await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,y:point.y-stick.height*.42}]})
  try{
    await page.waitForFunction(()=>parseInt(document.querySelector('#speed').innerText,10)>=6)
    result.speed=await text('#speed')
  }finally{
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }
  await page.locator('#mode').waitFor({state:'visible'})
  await tap('#mode')
  assert.match(await text('#mode'),/Сісти в авто/)
  await tap('#radar')
  result.destinations=await page.locator('#list button').count()
  assert.equal(result.destinations,cameras.length)
  assert.equal(await page.locator('#list button').filter({hasText:'Запорізький дуб'}).count(),1)
  const atlas=page.locator('#atlas')
  const pixels=()=>atlas.evaluate(c=>c.toDataURL('image/png'))
  const streets=await pixels()
  await tap('#layer')
  assert.equal(await text('#layer'),'Вулиці')
  result.satelliteChanged=(await pixels())!==streets
  assert.ok(result.satelliteChanged)
  await page.getByRole('button',{name:/Бульвар Шевченка/}).tap()
  assert.match(await text('#list [aria-current=true]'),/Шевченка/)
  await tap('#mark')
  await page.locator('#places').waitFor({state:'hidden'})
  await page.waitForFunction(()=>!document.querySelector('#goal').hidden)
  await page.screenshot({path:fileURLToPath(new URL('marker.png',output))})
  result.markerVisible=await page.locator('#goal').isVisible()
  assert.ok(result.markerVisible,'Marked destination is hidden on a touch screen')
  await tap('#goal')
  await page.locator('#goal').waitFor({state:'hidden'})
  await tap('#radar')
  await tap('#go')
  result.arrival=await here('Бульвар Шевченка')
  await tap('#radar')
  await page.getByRole('button',{name:/Правди/}).tap()
  await tap('#go')
  result.return=await here('Правди, 6')
  assert.deepEqual(result.httpRequests,[])
  assert.deepEqual(result.errors,[])
}catch(e){result.errors.push(e.message)}
finally{
  await browser.close()
  if(result.sha256!==await hash())result.errors.push('The local file changed during the test')
  result.pass=!result.errors.length&&!result.httpRequests.length
  await writeFile(new URL('offline.json',output),JSON.stringify(result,null,2)+'\n')
  console.log(result)
  if(!result.pass)process.exitCode=1
}
