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
  servers:{...desktop,counts:[200,64,0,7,0,0,0,0,0,9],pick:'Сервер 4',wants:'4'},
  default:{...phone,counts:[200,64,0,0,0,0,0,0,0,0],wants:'2',ride:'Лелека',sky:true,
    // The second page of a visit comes from the service worker, which would bring the real relay back.
    serviceWorkers:'block'},
  iphone:{...phone,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',flat:true},
  oldIphone:{...phone,strip:true},
  // Less motion removes the flight, never the choice of place and transport.
  stillPhone:{...phone,reducedMotion:'reduce',ride:'Лелека'},
  stillDesktop:{...desktop,reducedMotion:'reduce',festival:true}
}
const server=await previewServer()
try{
  await withBrowser(async browser=>{
    for(const [name,{counts,pick,wants,ride,festival,strip:old,flat,sky,...context}] of Object.entries(cases)){
      if(only&&!only.split(',').includes(name))continue
      const sockets=[]
      const {page,errors}=await openGame(browser,{...visitor,init:old?[visitor.init,strip]:visitor.init,base:server.game,query:'',frames:false,waitUntil:'domcontentloaded',...context,async setup(page){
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
        assert.equal(await page.locator('#weather').inputValue(),sky?'Overcast':'Rain','the city opens in the chosen weather')
        if(ride)assert.ok(await page.locator('#craftHud').isVisible(),'the stork flies at once')
        // A phone meets the others after its own street.
        for(let i=0;i<240&&!sockets.length;i++)await page.waitForTimeout(1000)
        assert.ok(sockets.length,'the shared city is joined')
        assert.equal(sockets[0].get('city'),wants??null)
        assert.deepEqual(errors,[])
        console.log(name,'ok')
      }finally{await page.close()}
    }
  })
}finally{await server.stop()}
