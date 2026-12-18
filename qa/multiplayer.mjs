import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
const output=process.env.TMPDIR||'/tmp'
const base=new URL(process.argv[2]??'http://localhost:5193')
assert.ok(['127.0.0.1','localhost'].includes(base.hostname))
async function leave(page){
  // Closing chat restores pointer lock to the canvas. Open it again so
  // the Solo click follows the same cursor-release path as a player.
  await page.keyboard.press('t')
  await page.waitForFunction(()=>!document.pointerLockElement)
  await page.locator('#connection').click({timeout:10000})
}
async function reconnect(page){
  const previous=await page.locator('#connection').innerText()
  await page.evaluate(()=>window.citySocket.close())
  await page.waitForFunction(previous=>{
    const title=document.querySelector('#connection').innerText
    return title.includes('Гість')&&title!==previous
  },previous,{timeout:20000})
  await page.locator('.cityTag:visible').first().waitFor({timeout:15000})
}
async function player(){
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  page.setDefaultTimeout(180000)
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,150))})
  // Close only the test player's transport, keeping the scene and the other client alive.
  await page.addInitScript(port=>{
    window.WebSocket=class extends WebSocket{
      constructor(address,...args){
        const url=new URL(address,location.href)
        const city=url.origin==='ws://127.0.0.1:8787'
        if(city)url.port=port
        super(url,...args)
        if(city)window.citySocket=this
      }
    }
  },process.env.ZP_QA_RELAY_PORT||'8787')
  await page.goto(new URL('/zp/?qa&multiplayer=local&traffic=off',base).href)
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
  const models=await a.locator('#model option').allTextContents()
  assert.equal(models.length,5)
  const start=await a.evaluate(()=>sim.player.model)
  for(let step=0;step<models.length;step++){
    const name=models[(start+step)%models.length]
    await b.waitForFunction(name=>sim.car.parent.children.some(group=>
      group!==sim.car&&group.visible&&group.children.some(car=>car.visible&&car.name===name)
    ),name,{timeout:15000})
    await a.keyboard.press('v')
    await a.keyboard.press(String((start+step+1)%models.length+2))
  }
  assert.equal(await a.evaluate(()=>sim.player.model),start)
  console.log('remote cars visible',models)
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
  await b.screenshot({path:output+'/zp-chat-after.png',timeout:90000})
  await b.evaluate(()=>sim.player.yaw+=.35)
  await a.keyboard.press('e')
  await a.waitForFunction(()=>!sim.player.drive)
  await a.keyboard.press('t')
  await a.keyboard.insertText('Зустрінемось тут')
  await a.keyboard.press('Enter')
  await b.waitForFunction(()=>document.querySelector('.cityTag span')?.textContent==='Зустрінемось тут')
  await b.screenshot({path:output+'/zp-chat-after-angle.png',timeout:90000})
  await b.waitForFunction(()=>!document.querySelector('.cityTag span')?.textContent)
  console.log('walk, bubble expiry')
  // The observer loses transport while the same speaker stays in the city.
  await reconnect(b)
  assert.equal(await b.locator('#cityLog button').count(),2,'reconnect lost the mute targets')
  await b.bringToFront()
  await b.keyboard.press('t')
  await b.screenshot({path:output+'/after-history.png'})
  await b.locator('#cityLog button').first().click({timeout:5000})
  assert.equal(await b.locator('#cityLog div').count(),0)
  await b.keyboard.press('Escape')
  await reconnect(b)
  const muted='Перевірка тиші'
  await a.bringToFront()
  await a.keyboard.press('t')
  await a.keyboard.insertText(muted)
  await a.keyboard.press('Enter')
  await a.getByText(muted,{exact:true}).first().waitFor({timeout:10000})
  await b.bringToFront()
  await b.keyboard.press('t')
  await b.keyboard.insertText('До зустрічі')
  await b.keyboard.press('Enter')
  await b.waitForFunction(()=>document.querySelector('.cityTag span:not(:empty)')?.textContent==='До зустрічі',null,{timeout:10000})
  assert.deepEqual(await b.locator('#cityLog bdi').allTextContents(),['До зустрічі'])
  await a.bringToFront()
  await leave(a)
  await b.waitForFunction(()=>!document.querySelector('.cityTag'),null,{timeout:15000})
  await b.screenshot({path:output+'/after-leave.png'})
  await b.bringToFront()
  await leave(b)
  assert.equal(await b.locator('#cityLog div').count(),0)
  assert.deepEqual(errors,[])
  console.log('mute and leave passed')
}finally{await browser.close()}
