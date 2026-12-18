import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
async function player(){
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  page.setDefaultTimeout(180000)
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,150))})
  await page.goto((process.argv[2]??'http://localhost:5193')+'/zp/?qa&multiplayer=local&traffic=off')
  await page.waitForFunction(()=>window.sim?.stats.frames>2)
  console.log('loaded',await page.locator('#connection').innerText())
  await page.waitForFunction(()=>document.querySelector('#connection').innerText.includes('Гість'))
  return page
}
try{
  const a=await player(),b=await player()
  await a.bringToFront()
  await a.evaluate(()=>{
    const p=sim.player
    p.x+=Math.sin(p.yaw)*10
    p.z-=Math.cos(p.yaw)*10
  })
  await b.waitForSelector('.cityTag:visible')
  console.log('remote car visible')
  await a.keyboard.press('t')
  assert.equal(await a.evaluate(()=>document.activeElement.id),'message')
  await a.keyboard.type('mewr')
  await a.keyboard.press('Escape')
  assert.equal(await a.evaluate(()=>sim.player.drive&&!sim.ui.paused),true)
  await a.keyboard.press('t')
  await a.keyboard.insertText('Привіт! Їдемо до Дніпра?')
  await a.keyboard.press('Enter')
  await b.waitForSelector('#cityLog div')
  assert.equal(await b.locator('#cityLog div').count(),1)
  console.log('message',await b.locator('#cityLog').innerText())
  await b.screenshot({path:'/tmp/zp-chat-after.png',timeout:90000})
  await b.evaluate(()=>sim.player.yaw+=.35)
  await a.keyboard.press('e')
  await a.waitForFunction(()=>!sim.player.drive)
  await a.keyboard.press('t')
  await a.keyboard.insertText('Зустрінемось тут')
  await a.keyboard.press('Enter')
  await b.waitForFunction(()=>document.querySelector('.cityTag span')?.textContent==='Зустрінемось тут')
  await b.screenshot({path:'/tmp/zp-chat-after-angle.png',timeout:90000})
  await b.waitForFunction(()=>!document.querySelector('.cityTag span')?.textContent)
  console.log('walk, bubble expiry')
  // The first line may have faded while Chrome captured the second view.
  await b.bringToFront()
  await b.keyboard.press('t')
  await b.locator('#cityLog button').first().click()
  assert.equal(await b.locator('#cityLog div').count(),0)
  await b.keyboard.press('Escape')
  await a.bringToFront()
  await a.locator('#connection').click()
  await b.waitForFunction(()=>!document.querySelector('.cityTag'))
  assert.deepEqual(errors,[])
  console.log('mute and leave passed')
}finally{await browser.close()}
