import assert from 'node:assert/strict'
import {openGame,shot,visitor,withBrowser} from './harness.mjs'
import {previewServer} from './servers.mjs'

// A friend's link sets the player down behind the sender, and the sender hears who came.
// The relay is played here: node qa/friendInvite.mjs [dir] [phone|desktop|lobby]
const [out,only]=process.argv.slice(2)
const relay='ws://127.0.0.1:8787/',room='ab12cd34-0000-4000-8000-000000000000'
const phone={viewport:{width:390,height:844},hasTouch:true,isMobile:true},desktop={viewport:{width:1280,height:720}}
// Sobornyi, about a kilometre from the usual start, and the way its traffic goes there.
const far={x:-420,z:-1230}
const pose=(name,at)=>({type:'pose',name,seq:at.seq??1,y:0,yaw:0,model:2,jump:false,...at})
const server=await previewServer()
try{
  await withBrowser(async browser=>{
    await Promise.all(['lobby','phone','desktop'].filter(mode=>!only||only===mode).map(async mode=>{
      const view=mode==='desktop'?desktop:phone
      let socket,beat,asked=[],road=far
      const roster=[{name:'Гість 42',pose:pose('Гість 42',{...far,nick:'Оля'})},{name:'Гість 43',pose:pose('Гість 43',{x:300,z:300})}]
      const {page,errors}=await openGame(browser,{...visitor,...view,base:mode==='lobby'?server.game:server.url,frames:false,waitUntil:'domcontentloaded',
        ...mode!=='lobby'&&{userAgent:undefined,init:()=>localStorage.setItem('zp-played','1')},
        query:mode==='lobby'?'mobile=1':'qa&multiplayer=local&traffic=off&friend=42.ab12cd34&city=3'+(mode==='phone'?'&mobile=1':''),
        async setup(page){
          await page.addInitScript(()=>{
            window.sent=[]
            Object.defineProperty(navigator,'share',{configurable:true,value:undefined})
            Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.sent.push(t)}}})
          })
          if(mode==='lobby')await page.route(url=>url.pathname==='/zp/',async route=>{
            const reply=await route.fetch()
            await route.fulfill({response:reply,body:(await reply.text()).replace(/(name="zp-relay" content=")[^"]*/,'$1'+relay)})
          })
          await page.route(relay.replace('ws','http')+'cities',route=>route.fulfill({json:{seats:200,online:[200,64,0,0,0,0,0,0,0,0]},headers:{'access-control-allow-origin':'*'}}))
          await page.routeWebSocket(url=>url.port==='8787',ws=>{
            asked.push(new URL(ws.url()).searchParams)
            socket=ws
            // A player who sends nothing is soon drawn no more.
            clearInterval(beat);let seq=2
            beat=setInterval(()=>{for(const p of roster)ws.send(JSON.stringify({...p.pose,seq:++seq,sent:Date.now()%1e6}))},200)
            ws.send(JSON.stringify({type:'welcome',city:3,cities:true,name:'Гість 50',roomId:room,roster,chat:true,rate:100,rally:true,rallyNow:Date.now()}))
          })
        }})
      page.setDefaultTimeout(60_000)
      if(mode==='lobby'){
        await page.locator('#lobby .open .go').waitFor()
        await page.locator('#lobby .online').waitFor()
        await shot(page,out,'lobby')
        await page.locator('#lobby .friend').click()
        await page.locator('.signIn .go').click()
        assert.match(await page.locator('.signIn [role=status]').innerText(),/нік/,'asks for a nickname first')
        await page.locator('.signIn input').fill('Оля')
        await page.locator('.signIn .go').click()
        const link=new URL((await page.evaluate(()=>window.sent[0])).split('\n')[1])
        assert.deepEqual([link.searchParams.get('nick'),link.searchParams.get('city')],['Оля','2'])
        await shot(page,out,'lobby-dialog')
        console.log(mode,'ok',link.href)
        return page.close()
      }
      await page.waitForFunction(()=>window.sim?.stats.frames>2&&!document.querySelector('body>#loading'),undefined,{polling:250,timeout:400_000})
      assert.equal(asked[0].get('city'),'3')
      assert.ok(!/friend|nick/.test(page.url()),'the link is used once')
      await page.waitForFunction(([x,z])=>Math.hypot(window.sim.player.x-x,window.sim.player.z-z)<60,[road.x,road.z],{polling:250,timeout:120_000})
      const at=await page.evaluate(()=>{const {x,y,z,drive}=window.sim.player;return {x,y,z,drive}})
      roster[0].pose.y=at.y
      console.log(mode,'landed',Math.round(Math.hypot(at.x-far.x,at.z-far.z)),'m away',JSON.stringify(at))
      await page.locator('#friendCard').waitFor()
      assert.match(await page.locator('#friendCard').innerText(),/Оля поруч із вами/)
      await page.waitForTimeout(3000)
      await shot(page,out,mode+'-guest')
      await page.locator('#friendCard .x').evaluate(e=>e.click())
      // Now this player invites. The map of the city stays as it was last drawn, so software rendering holds nothing up.
      await page.evaluate(()=>{window.sim.renderer.render=()=>{};document.activeElement?.blur()})
      if(mode==='phone')await page.evaluate(()=>{window.sim.ui.showRoom()})
      else await page.keyboard.down('Tab')
      await page.locator('#roomFriend').waitFor({timeout:15_000}).catch(async e=>{
        console.log(await page.evaluate(()=>[document.activeElement?.id,document.body.className,document.getElementById('roomList').hidden,document.getElementById('roomFriend').outerHTML]))
        throw e
      })
      await shot(page,out,mode+'-room')
      if(mode==='phone')await page.locator('#roomFriend').click()
      else await page.keyboard.press('KeyB')
      await page.waitForFunction(()=>window.sent.length)
      if(mode==='desktop')await page.keyboard.up('Tab')
      const link=new URL((await page.evaluate(()=>window.sent[0])).split('\n')[1])
      assert.equal(link.searchParams.get('friend'),'50.ab12cd34')
      assert.equal(link.searchParams.get('city'),'3')
      socket.send(JSON.stringify({type:'join',name:'Гість 51'}))
      socket.send(JSON.stringify(pose('Гість 51',{x:at.x+6,y:at.y,z:at.z+6,nick:'Ігор'})))
      await page.locator('#friendCard').waitFor()
      assert.match(await page.locator('#friendCard').innerText(),/Ігор поруч із вами/)
      await shot(page,out,mode+'-host')
      assert.deepEqual(errors,[])
      console.log(mode,'ok',link.search)
      clearInterval(beat)
      await page.close()
    }))
  })
}finally{await server.stop()}
