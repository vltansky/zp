import assert from 'node:assert/strict'
import {withBrowser,openGame,visitor,shot} from './harness.mjs'
import {previewServer} from './servers.mjs'

// The start lobby as a player meets it, without ?qa: node qa/lobby.mjs [dir] [case,case]
const [out,only]=process.argv.slice(2)
const relay='ws://127.0.0.1:8787/'
// iPhones before iOS 16.4: the lobby shows its pictures instead of the 3D stage.
const strip=()=>{delete globalThis.OffscreenCanvas;delete globalThis.DecompressionStream;delete AbortSignal.timeout}
const desktop={viewport:{width:800,height:450}},phone={viewport:{width:390,height:844},hasTouch:true,isMobile:true,query:'mobile=1'}
const cases={
  // A relay before /cities: no number, no servers, the usual shared city.
  older:{...desktop,festival:true},
  servers:{...desktop,counts:[200,64,0,7,0,0,0,0,0,9],pick:'Сервер 4',wants:'4',moved:[-1453,-1918]},
  default:{...phone,counts:[200,64,0,0,0,0,0,0,0,0],wants:'2',ride:'Лелека',sky:true,
    // The second page of a visit comes from the service worker, which would bring the real relay back.
    serviceWorkers:'block'},
  iphone:{...phone,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',flat:true},
  oldIphone:{...phone,strip:true},
  // One press returns the player to the same lane, season, weather and car.
  again:{...desktop,visit:{p:[-1453,-1917.6],yaw:3.75,foot:false,season:'summer',weather:'Overcast',hour:10,car:'Daewoo Lanos',colour:'red',street:'гребля ДніпроГЕС',recent:['Daewoo Lanos','stork']},serviceWorkers:'block'},
  // A walker who has flown before: the last vehicle is ready in its own group.
  recent:{...phone,visit:{p:[63,-489],yaw:0,foot:true,season:'winter',weather:'Rain',hour:15.75,car:'Daewoo Lanos',ride:'heli',recent:['heli','Daewoo Lanos']}},
  // Less motion removes the flight, never the choice of place and transport.
  stillPhone:{...phone,reducedMotion:'reduce',ride:'Лелека'},
  stillDesktop:{...desktop,reducedMotion:'reduce',festival:true}
}
const server=await previewServer()
try{
  await withBrowser(async browser=>{
    for(const [name,{counts,pick,wants,ride,festival,moved,strip:old,flat,sky,visit,...context}] of Object.entries(cases)){
      if(only&&!only.split(',').includes(name))continue
      const sockets=[]
      const {page,errors}=await openGame(browser,{...visitor,init:old?[visitor.init,strip]:visitor.init,base:server.game,query:'',frames:false,waitUntil:'domcontentloaded',...context,async setup(page){
        if(visit)await page.addInitScript(v=>localStorage['zp-last-visit']??=v,JSON.stringify(visit))
        await page.route(url=>url.pathname==='/zp/',async route=>{
          const reply=await route.fetch()
          await route.fulfill({response:reply,body:(await reply.text()).replace(/(name="zp-relay" content=")[^"]*/,'$1'+relay)})
        })
        await page.route(relay.replace('ws','http')+'cities',route=>counts
          ?route.fulfill({json:{seats:200,online:counts},headers:{'access-control-allow-origin':'*'}}):route.fulfill({status:404}))
        await page.routeWebSocket(url=>url.port==='8787',ws=>{
          sockets.push(new URL(ws.url()).searchParams)
          ws.send(JSON.stringify({type:'welcome',city:Number(wants)||undefined,name:'Гість 5',roster:[],chat:true,rate:100}))
        })
      }})
      try{
        await page.locator('#lobby .open .go').waitFor()
        if(name==='again'){
          assert.equal(await page.locator('#lobby .open .name').innerText(),'Продовжити')
          assert.equal(await page.locator('#lobby .open p').innerText(),'гребля ДніпроГЕС · Daewoo Lanos · Хмарно')
          assert.equal(await page.locator('#lobby .open .go').innerText(),'Грати','the last visit starts at once')
          await shot(page,out,name+'-place')
          await Promise.all([page.waitForURL(/season=summer/),page.locator('#lobby .open .go').click()])
          await page.locator('body>#loading').waitFor({state:'detached',timeout:240000})
          // The page writes the visit again after ten seconds of play.
          await page.evaluate(()=>localStorage.removeItem('zp-last-visit'))
          await page.waitForFunction(()=>localStorage['zp-last-visit'],null,{timeout:60000})
          const now=await page.evaluate(()=>JSON.parse(localStorage['zp-last-visit']))
          await shot(page,out,name+'-city')
          assert.ok(Math.hypot(now.p[0]-visit.p[0],now.p[1]-visit.p[1])<3,'the same place: '+now.p)
          assert.ok(Math.abs(now.hour-visit.hour)<.5,'the same hour: '+now.hour)
          for(const key of ['foot','season','weather','car','colour'])assert.equal(now[key],visit[key],key)
          assert.deepEqual(errors,[])
          console.log(name,'ok')
          continue
        }
        if(name==='recent'){
          await page.locator('#lobby .name').nth(1).click()
          await page.locator('#lobby .open .go').click()
          await page.locator('#lobby .skyFoot .go').click()
          assert.equal(await page.locator('#lobby .kinds [aria-pressed=true]').innerText(),'Недавні')
          assert.deepEqual(await page.locator('#lobby .strip button').allInnerTexts(),['Гелікоптер','Daewoo Lanos'])
          assert.equal(await page.locator('#lobby .strip [aria-pressed=true]').innerText(),'Гелікоптер')
          await page.waitForTimeout(1500)
          await shot(page,out,name+'-garage')
          console.log(name,'ok')
          continue
        }
        if(counts){
          const list=page.locator('#lobby .servers button')
          await page.locator('#lobby .server').click()
          assert.equal(await list.count(),counts.slice(0,9).filter(Boolean).length,'empty servers and the one for idle players stay hidden')
          assert.ok(await list.first().isDisabled(),'a full server cannot be chosen')
          await shot(page,out,name+'-place')
          if(pick)await list.filter({hasText:pick}).click()
          else await page.keyboard.press('Escape')
        }else{
          await page.waitForTimeout(1500)
          assert.ok(!await page.locator('#lobby .online').isVisible(),'nothing false is shown')
        }
        if(festival){
          await page.locator('#lobby .name').last().click()
          await page.getByRole('button',{name:'Площа Фестивальна',exact:true}).click()
        }
        if(moved){
          // The avenue is already being built when the player turns to the dam.
          await page.waitForFunction(()=>parseInt(document.querySelector('.loadTrack span')?.textContent)>=78,null,{timeout:120000})
          assert.equal(sockets.length,0,'nobody joins before a server is picked')
          await page.locator('#lobby .name').nth(1).click()
        }
        // The first step only leads on: no start and no loading share there.
        assert.equal(await page.locator('#lobby .open .go').innerText(),'Далі')
        await page.locator('#lobby .open .go').click()
        const weather=page.locator('#lobby .weathers')
        await weather.waitFor()
        if(sky){
          await Promise.all([page.waitForURL(/season=summer/),page.getByRole('button',{name:'Літо',exact:true}).click()])
          assert.equal(await page.locator('#lobby h2').innerText(),'Ясно','the other season opens this step again')
          await weather.getByRole('button',{name:'Хмарно',exact:true}).click()
        }
        const number=counts&&new RegExp('^'+counts.reduce((a,b)=>a+b)+' .* онлайн$'),online=page.locator('#lobby .online:visible')
        if(counts)assert.match(await online.innerText(),number,'the number stays on the weather step')
        await shot(page,out,name+'-weather')
        await page.locator('#lobby .skyFoot .go').click()
        const thumbs=page.locator('#lobby .strip button'),pressed=page.locator('#lobby .kinds [aria-pressed=true]')
        assert.deepEqual(await thumbs.allInnerTexts(),['ЗАЗ-1102 Таврія','Лелека','Гелікоптер'],'a new player sees the recommended transport first')
        if(ride){
          // The same stork stands in two groups: the arrows and the tabs keep the one that is open.
          await page.keyboard.press('ArrowRight')
          assert.equal(await pressed.innerText(),'Радимо')
          await page.getByRole('button',{name:'Небо й вода',exact:true}).click()
          assert.equal(await page.locator('#lobby .strip [aria-pressed=true]').innerText(),ride)
          await page.getByRole('button',{name:'Авто',exact:true}).click()
          await thumbs.filter({hasText:'Daewoo Lanos'}).click()
          await page.getByRole('button',{name:'Радимо',exact:true}).click()
          assert.equal(await page.locator('#lobby .strip [aria-pressed=true]').innerText(),'Daewoo Lanos','the chosen car comes along')
          await thumbs.filter({hasText:ride}).click()
        }
        assert.match(await page.locator('#lobby>.go small').innerText(),/%|готове/)
        if(flat){
          await page.locator('#lobby .tuneTab').click()
          await page.locator('#lobby .tuning .bodyFinish').nth(3).click()
          assert.equal(await page.locator('#lobby .tuneActions button').last().isDisabled(),true)
          assert.ok(await page.locator('#lobby .tuneSketch').isVisible())
          assert.equal(await page.evaluate(()=>localStorage.getItem('zp-tuning-tavria')),null)
          assert.ok(await page.evaluate(()=>document.querySelector('#lobby .stage').getBoundingClientRect().bottom<=document.querySelector('#lobby .card').getBoundingClientRect().top+1))
          await shot(page,out,name+'-tuning')
          await page.locator('#lobby .tuneTab').click()
          await page.waitForTimeout(6000)
          assert.equal(await page.locator('#lobby .stage.live').count(),0,'an iPhone draws no second 3D view')
          assert.ok(await page.locator('#lobby .stage img').evaluate(i=>i.naturalWidth>0),'it shows the picture of the car')
        }
        if(counts)assert.match(await online.innerText(),number,'and beside the transport')
        await shot(page,out,name+'-garage')
        await page.locator('#lobby>.go').click()
        await page.locator('body>#loading').waitFor({state:'detached',timeout:240000})
        assert.equal(await page.locator('#lobby').count(),0)
        await page.waitForTimeout(4000)
        await shot(page,out,name+'-city')
        assert.equal(await page.locator('#weather').inputValue(),sky?'Overcast':'Clear','the city opens in the chosen weather')
        if(ride)assert.ok(await page.locator('#craftHud').isVisible(),'the stork flies at once')
        // A phone meets the others after its own street.
        for(let i=0;i<240&&!sockets.length;i++)await page.waitForTimeout(1000)
        assert.ok(sockets.length,'the shared city is joined')
        assert.equal(sockets[0].get('city'),wants??null)
        assert.deepEqual(errors,[])
        if(moved){
          const {p}=await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));return JSON.parse(localStorage['zp-last-visit'])})
          assert.ok(Math.hypot(p[0]-moved[0],p[1]-moved[1])<40,'the city moved to the picked place: '+p)
        }
        if(ride){
          const kept=await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));return JSON.parse(localStorage['zp-last-visit'])})
          assert.deepEqual([kept.ride,kept.recent[0],kept.weather],['stork','stork',sky?'Overcast':'Clear'],'leaving keeps the flight for the next visit')
        }
        console.log(name,'ok')
      }finally{await page.close()}
    }
  })
}finally{await server.stop()}
