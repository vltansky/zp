import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {chatShell,mount} from './mount.mjs'

const minute=60*1000,join='Вайбкодите? Долучайтеся: github.com/vltansky/zp'
const alpha='Це альфа-версія! Всі ідеї та претензії щодо локацій бажано висловлювати через внутрішню ігрову кнопку "I" прив\'язкою по місцевості'
await withBrowser(async browser=>{
  for(const touch of [false,true]){
    const html=chatShell+'<button id="chatMenu" hidden></button>'
    const {page,errors}=await mount(browser,`import {multiplayer} from './src/multiplayer.ts'
window.game={multiplayer}`,{query:'qa&multiplayer=local'+(touch?'&touch=1':''),viewport:touch?{width:390,height:844}:{width:1280,height:800},html})
    await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
    await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
    await page.evaluate(touch=>{
      window.sent=[]
      document.body.classList.toggle('touchUi',touch)
      if(touch)document.body.classList.add('noScreenChat')
      window.WebSocket=class {
        static OPEN=1
        readyState=1
        constructor(){window.socket=this}
        send(raw){if(raw!=='ping')sent.push(JSON.parse(raw))}
        close(){}
        emit(data){this.onmessage({data:JSON.stringify(data)})}
        welcome(roomId='test'){this.emit({type:'welcome',roomId,chat:true,name:'self',roster:[]})}
      }
      const loading=document.createElement('div');loading.id='loading';document.body.append(loading)
      game.multiplayer({touch,atlas:{},player:{drive:false},release(){},toast(){}},{follow(){},guests(){}},{add(){}})
      socket.welcome()
    },touch)
    const history=()=>page.locator('#cityLog .chatSystem').allTextContents()
    const links=page.locator('#cityLog .chatSystem a')
    assert.equal(await links.count(),1,'record the notice on connection')
    await page.evaluate(()=>document.getElementById('loading').remove())
    await page.clock.fastForward(500)
    assert.deepEqual(await history(),['Спільнота: t.me/misto_ua_official',alpha])
    assert.deepEqual(await links.evaluateAll(list=>list.map(a=>[a.href,a.target,a.rel.split(' ').includes('noopener')])),[
      ['https://t.me/misto_ua_official','_blank',true]
    ])
    assert.equal(await page.locator('#cityLog .chatSystem[data-sender],#cityLog .chatSystem button').count(),0)
    if(touch){
      assert.equal(await page.locator('#phoneFeed .chatSystem').count(),2)
      assert.equal(await page.locator('#phoneChat').isVisible(),false)
      await page.evaluate(()=>document.body.classList.remove('noScreenChat'))
      assert.equal(await page.locator('#phoneChat').isVisible(),true)
      assert.equal(await page.locator('#phoneFeed .chatSystemUrl').first().evaluate(e=>getComputedStyle(e).pointerEvents),'none')
    }
    await page.clock.fastForward(24000)
    assert.equal(await page.locator('#phoneFeed > div').count(),0)
    assert.equal((await history()).length,2)

    // An automatic reconnect in the same room keeps the original schedule.
    await page.evaluate(()=>socket.onclose({code:1006}))
    await page.clock.fastForward(5000)
    await page.evaluate(()=>{if(socket)socket.welcome()})
    assert.equal((await history()).length,2)
    const elapsed=await page.evaluate(()=>Date.now()-new Date('2026-01-01T00:00:01.500Z').getTime())
    if(touch)await page.evaluate(()=>document.body.classList.add('noScreenChat'))
    // The alpha notice returns every five minutes as one row, the link every twenty.
    const fresh=()=>page.locator('#cityLog .chatNotice:not(.old)').count()
    await page.clock.fastForward(5*minute-elapsed-1000)
    assert.equal(await fresh(),0)
    await page.clock.fastForward(1000)
    assert.equal(await fresh(),1)
    assert.deepEqual(await history(),['Спільнота: t.me/misto_ua_official',alpha])
    for(let i=0;i<3;i++)await page.clock.fastForward(5*minute)
    assert.deepEqual(await history(),['Спільнота: t.me/misto_ua_official',join,'Спільнота: t.me/misto_ua_official',alpha])
    assert.deepEqual(await page.evaluate(()=>sent.filter(m=>m.type==='chat')),[],'system notices must stay local')
    await page.evaluate(()=>document.getElementById('connection').click())
    assert.equal((await history()).length,0)
    await page.clock.fastForward(21*minute)
    assert.equal((await history()).length,0,'no notices in solo')
    await page.evaluate(()=>{document.getElementById('connection').click();socket.welcome()})
    assert.equal((await history()).length,2,'joining again shows the notices')
    assert.deepEqual(errors,[])
    await page.close()
    console.log(touch?'phone':'desktop','system notices passed')
  }
})
