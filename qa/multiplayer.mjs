import assert from 'node:assert/strict'
import {launch} from './harness.mjs'
import {cityServers,relayInit} from './servers.mjs'
const browser=await launch()
const errors=[]
const output=process.env.TMPDIR||'/tmp'
// Without a URL argument the check starts a dev server and relay on free ports.
const servers=await cityServers(process.argv[2])
const base=new URL(servers.dev.url)
assert.ok(['127.0.0.1','localhost'].includes(base.hostname))
// The relay gives a returning player the same name, so a new socket and the
// restored title together prove the reconnect.
async function reconnect(page){
  const title=await page.locator('#cityStatus').innerText()
  await page.evaluate(()=>{
    window.closedSocket=window.citySocket
    window.citySocket.close()
  })
  await page.waitForFunction(()=>window.citySocket!==window.closedSocket&&window.citySocket.readyState===1&&
    document.querySelector('#cityStatus').innerText.includes('Гість'),null,{timeout:20000})
  assert.equal(await page.locator('#cityStatus').innerText(),title,'reconnect changed the name')
  await page.locator('.cityTag:visible').first().waitFor({timeout:15000})
}
async function player(seconds){
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  page.setDefaultTimeout(180000)
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,150))})
  // window.citySocket lets reconnect() close only the test player's transport,
  // keeping the scene and the other client alive.
  const {script,arg}=relayInit(servers.relay.port)
  await page.addInitScript(script,arg)
  await page.addInitScript(s=>localStorage.setItem('zp-stats',JSON.stringify([['qa',s,1000,[],1]])),seconds)
  if(seconds===7260)await page.addInitScript(()=>{
    localStorage.setItem('zp-title','time-gold')
    localStorage.setItem('zp-tuning-2107','90')
    localStorage.setItem('zp-district','kosmos')
    localStorage.setItem('zp-plate-digits','0123')
    localStorage.setItem('zp-public-plate','1')
  })
  await page.goto(new URL('/zp/?qa&multiplayer=local&traffic=off',base).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>2)
  console.log('loaded',await page.locator('#cityStatus').innerText())
  await page.waitForFunction(()=>document.querySelector('#cityStatus').innerText.includes('Гість'))
  return page
}
try{
  const a=await player(7260),b=await player(3600)
  // Each sees the other's play time on Tab, the longer one first.
  for(const page of [a,b]){
    await page.waitForFunction(()=>{
      window.sim.ui.showRoom()
      return [...document.querySelectorAll('#roomNames li:not(.head) .time')].map(e=>e.textContent).join()==='2 год 1 хв,1 год'
    },null,{timeout:90000})
    assert.match(await page.locator('#roomNames .publicStyle').first().innerText(),/Космос/)
    assert.match(await page.locator('#roomNames .publicStyle').first().innerText(),/Корінний запоріжець/)
    await page.evaluate(()=>{document.getElementById('roomList').hidden=true})
  }
  console.log('scores shared')
  await a.bringToFront()
  await a.evaluate(()=>{
    const p=sim.player
    p.x+=Math.sin(p.yaw)*10
    p.z-=Math.cos(p.yaw)*10
  })
  await b.waitForSelector('.cityTag:visible')
  const models=await a.locator('#model option').allTextContents()
  assert.equal(models.length,13)
  assert.deepEqual(models.slice(-2),['BMW M5','Audi RS6'])
  // Remote drivers use the seven cabin and handling profiles.
  const profiles=models.slice(0,7)
  const start=await a.evaluate(()=>sim.player.model)
  for(let step=0;step<profiles.length;step++){
    const name=profiles[(start+step)%profiles.length]
    await b.waitForFunction(name=>sim.car.parent.children.some(group=>
      group!==sim.car&&group.visible&&group.children.some(actors=>
        actors.visible&&actors.children.some(car=>car.visible&&car.name.replace(/^VAZ-/,'ВАЗ-')===name)
      )
    ),name,{timeout:15000})
    // Wait for the 2107's score update while it is still selected. The
    // relay batches finishes independently from the faster pose updates.
    if(name===profiles[0]){
      await b.waitForFunction(()=>sim.car.parent.children.some(group=>
        group!==sim.car&&group.visible&&group.children.some(actors=>actors.visible&&actors.children.some(car=>{
          if(!car.visible||car.name.replace(/^VAZ-/,'ВАЗ-')!=='ВАЗ-2107')return false
          let tint=false,rims=false,stripes=false
          car.traverse(o=>{
            const key=o.material?.customProgramCacheKey?.()??''
            if(key.endsWith('|film'))tint=true
            if(key.endsWith('|rim'))rims=true
            if(key.endsWith('|body-2'))stripes=true
          })
          return tint&&rims&&stripes
        }))),null,{timeout:30000})
      console.log('remote tint, racing stripes and chrome rims visible')
    }
    // Not every car has a number key in the transport panel.
    await a.evaluate(index=>{
      const model=document.querySelector('#model')
      model.selectedIndex=index
      model.dispatchEvent(new Event('change'))
    },(start+step+1)%profiles.length)
  }
  assert.equal(await a.evaluate(()=>sim.player.model),start)
  console.log('remote cars visible',profiles)
  await a.keyboard.press('t')
  assert.equal(await a.evaluate(()=>document.activeElement.id),'message')
  await a.keyboard.type('mewr')
  await a.keyboard.press('Escape')
  assert.equal(await a.evaluate(()=>sim.player.drive&&!sim.ui.paused),true)
  await a.keyboard.press('t')
  await a.keyboard.insertText('Привіт! Їдемо до Дніпра?')
  await a.keyboard.press('Enter')
  await b.waitForSelector('#cityLog div:not(.chatSystem)')
  assert.equal(await b.locator('#cityLog div:not(.chatSystem)').count(),1)
  console.log('message',await b.locator('#cityLog').innerText())
  await b.screenshot({path:output+'/zp-chat-after.png',timeout:90000})
  await b.evaluate(()=>sim.player.yaw+=.35)
  await a.keyboard.press('f')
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
  assert.equal(await b.locator('#cityLog button:not(.report)').count(),2,'reconnect lost the mute targets')
  await b.bringToFront()
  await b.keyboard.press('t')
  await b.screenshot({path:output+'/after-history.png'})
  await b.locator('#cityLog button:not(.report)').first().click({timeout:5000})
  assert.equal(await b.locator('#cityLog div:not(.chatSystem)').count(),0)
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
  // Start sharing traffic only after chat checks so a reconnect cannot
  // change which guest owns the simulation during this regression.
  for(const page of [a,b])await page.evaluate(()=>{sim.ui.traffic=true})
  await b.waitForFunction(()=>sim.traffic.cars.some(car=>!car.lane))
  const frame=await b.evaluate(()=>sim.stats.frames)
  await b.waitForFunction(start=>sim.stats.frames>start+5,frame)
  await a.keyboard.press('t')
  await a.locator('#connection').click({timeout:10000})
  await b.waitForFunction(()=>!document.querySelector('.cityTag'),null,{timeout:15000})
  await b.screenshot({path:output+'/after-leave.png'})
  await b.bringToFront()
  await b.keyboard.press('t')
  await b.locator('#connection').click({timeout:10000})
  assert.equal(await b.locator('#cityLog div:not(.chatSystem)').count(),0)
  assert.deepEqual(errors,[])
  console.log('mute and leave passed')
}finally{await browser.close();await servers.stop()}
