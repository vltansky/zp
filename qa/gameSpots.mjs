// The games on the map in a real browser: marks, the «Ігри» tab, the button on
// every spot, and a mode that waits in the list while football has the pitch.
//   node qa/gameSpots.mjs [url] [folder for pictures] [desktop|phone]
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {launch,openGame} from './harness.mjs'
import {cityServers,relayInit} from './servers.mjs'
import {revision} from '../src/cityWire.ts'

const dir=process.argv[3]??'dist/gameSpots'
mkdirSync(dir,{recursive:true})
const servers=await cityServers(process.argv[2]),browser=await launch()
// Somebody else gathers people for football.
async function gather(){
  const ws=new WebSocket(servers.relay.url+'/?football=1&v='+revision,{headers:{Origin:new URL(servers.dev.url).origin}})
  ws.onmessage=e=>{if(String(e.data).startsWith('{"type":"welcome"'))ws.send(JSON.stringify({type:'football-request',act:'join'}))}
  const timer=setInterval(()=>{if(ws.readyState===1)ws.send('ping')},5000)
  return ()=>{clearInterval(timer);ws.close()}
}
async function check(name,more){
  const {page,errors}=await openGame(browser,{base:servers.dev.url,query:'qa&snowfight&paintball&season=winter&multiplayer=local&traffic=off',init:relayInit(servers.relay.port),viewport:{width:1100,height:700},...more})
  await page.waitForFunction(()=>sim.ui.modes?.of('snowfight')?.status,undefined,{timeout:90000})
  const leave=await gather()
  await page.waitForFunction(()=>sim.ui.modes.of('snowfight').status.taken==='football',undefined,{timeout:20000})
  const marks=await page.evaluate(()=>sim.ui.atlas.callers().map(c=>c.who))
  for(const want of ['Коло на час','Ніч на Райдузі','Таксі й Турбо Таксі','Кубок Запоріжжя','Чекпойнти','Сніговий бій · Пейнтбол · 5 на 5'])assert.ok(marks.includes(want),want+' of '+marks)
  // The list of games keeps the snow fight and says what it waits for.
  await page.evaluate(()=>sim.games.open());await page.waitForSelector('#gameDesk[open]')
  const rows=await page.evaluate(()=>[...document.querySelectorAll('.matchStart')].map(b=>b.innerText))
  assert.equal(rows.length,3);assert.match(rows[1],/Пейнтбол\s+Поле зайняте/);assert.match(rows[0],/Сніговий бій\s+Поле зайняте: 5 на 5 · звільниться за ~\d+ хв/)
  await page.evaluate(()=>document.querySelector('.matchStart').scrollIntoView({block:'center'}));await page.screenshot({path:`${dir}/${name}-list.png`})
  await page.evaluate(()=>document.querySelector('.matchStart').click())
  assert.equal(await page.evaluate(()=>!!sim.ui.modes.of('snowfight').joined),false)
  // The map: marks over the whole city, then the tab with every game.
  await page.evaluate(()=>document.getElementById('places').open||document.getElementById('mini').click());await page.waitForSelector('#places[open]')
  console.log(name,'map open')
  await page.waitForTimeout(800);await page.screenshot({path:`${dir}/${name}-map.png`})
  await page.evaluate(()=>document.getElementById('mapGames').click());await page.waitForTimeout(800)
  const list=await page.evaluate(()=>[...document.querySelectorAll('#list button')].map(b=>b.innerText.replace(/\s+/g,' ')))
  for(const mark of marks)assert.ok(list.some(l=>l.includes(mark)),mark+' in the tab of '+list)
  await page.evaluate(()=>[...document.querySelectorAll('#list button')].find(b=>/Таксі/.test(b.innerText)).click());await page.waitForTimeout(500)
  await page.screenshot({path:`${dir}/${name}-tab.png`})
  // «Перейти» ends beside the spot, where its button waits.
  await page.evaluate(()=>document.getElementById('go').click())
  await page.waitForFunction(()=>!sim.ui.paused&&!document.getElementById('myruStart').hidden,undefined,{timeout:40000})
  await page.waitForTimeout(1500);await page.screenshot({path:`${dir}/${name}-spot.png`})
  const found={}
  for(const id of ['cabs','cup','checkpoints']){
    found[id]=await page.evaluate(async id=>{
      const at={cabs:[-375,-830],cup:[457,-178],checkpoints:[2224,1222]}[id],p=sim.player
      while(sim.ui.paused)await new Promise(r=>setTimeout(r,50))
      Object.assign(p,{x:at[0],z:at[1],drive:false,speed:0});p.y=sim.world.ground(...at);sim.games.frame(.3)
      const button=document.getElementById('myruStart'),text=button.hidden?'':button.innerText
      button.click()
      for(let i=0;i<100&&!document.querySelector('#gameDesk[open]')&&id!=='checkpoints';i++)await new Promise(r=>setTimeout(r,50))
      const title=document.querySelector('#gameDesk[open] h2')?.innerText
      document.querySelector('#gameDesk')?.close()
      return {text,title}
    },id)
  }
  console.log(name,JSON.stringify({marks,rows,found}))
  assert.match(found.cabs.text,/Таксі/);assert.match(found.cabs.title,/Турбо Таксі/)
  assert.match(found.cup.title,/Кубок|Літо|Перегони/);assert.match(found.checkpoints.text,/Чекпойнти/)
  await page.waitForFunction(()=>/Чекпойнти/.test(document.getElementById('rally')?.innerText??''),undefined,{timeout:20000})
  leave()
  // The older two start at once: the lap for a slow driver, the night for whoever passes.
  for(const [id,p,drive,job] of [['lap',[920,213.4],true,'myru-trial'],['meet',[565,1545],false,'rainbow-meet']]){
    await page.evaluate(([[x,z],drive])=>{const p=sim.player;Object.assign(p,{x,z,drive,speed:0});p.y=sim.world.ground(x,z);sim.games.frame(.3)},[p,drive])
    assert.ok(await page.evaluate(()=>!document.getElementById('myruStart').hidden),id+' has its button')
    await page.evaluate(()=>dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ',shiftKey:true})))
    await page.waitForFunction(()=>sim.games.running,undefined,{timeout:30000})
    assert.equal(await page.evaluate(()=>sim.games.desk.play.mission.id),job)
    await page.evaluate(()=>sim.games.open());await page.waitForSelector('#gameDesk[open]')
    await page.evaluate(()=>[...document.querySelectorAll('#gameDesk footer button')].at(-1).click())
    await page.waitForFunction(()=>!sim.games.running&&!sim.ui.paused,undefined,{timeout:15000})
  }
  await page.waitForFunction(()=>!sim.ui.modes.of('snowfight').status.taken,undefined,{timeout:20000})
  assert.deepEqual(errors,[])
  await page.close()
}
try{
  const only=process.argv[4]
  if(only!=='phone')await check('desktop')
  if(only!=='desktop')await check('phone',{viewport:{width:390,height:780},isMobile:true,hasTouch:true})
  console.log('ok')
}finally{await browser.close();await servers.stop()}
