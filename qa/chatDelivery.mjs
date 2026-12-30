import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Exercise the real composer and wire callbacks without a city load or a network connection.
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`import {multiplayer} from './src/multiplayer.ts'
window.game={multiplayer}`,{
    query:'qa&multiplayer=local',viewport:{width:700,height:350},
    // Match an embed that grants scripts and origin access but blocks form navigation.
    route:()=>({contentType:'text/html',body:'<div id="ui"></div>',
      headers:{'content-security-policy':'sandbox allow-scripts allow-same-origin'}})
  })
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
  await page.evaluate(()=>{
    window.sent=[]
    window.WebSocket=class {
      static OPEN=1
      readyState=1
      constructor(){window.socket=this}
      send(raw){
        if(raw==='ping')return
        if(window.fail)throw new Error('send failed')
        sent.push(JSON.parse(raw))
      }
      close(){}
      emit(data){this.onmessage({data:JSON.stringify(data)})}
      welcome(){this.emit({type:'welcome',roomId:'test',chat:true,name:'self',roster:[]})}
    }
    game.multiplayer({player:{drive:false},release(){},toast(){}},{follow(){},guests(){}},{add(){}})
    socket.welcome()
  })
  const input=page.locator('#message'),output=page.locator('#cityChat output')
  const submit=async text=>{
    await page.keyboard.press('t')
    if(text!==undefined)await input.fill(text)
    await page.keyboard.press('Enter')
  }
  const echo=()=>page.evaluate(()=>socket.emit({...sent.at(-1),name:'self'}))
  const reject=()=>page.evaluate(()=>socket.emit({type:'reject',id:sent.at(-1).id}))
  const timeout=()=>page.clock.fastForward(5001)
  await page.keyboard.press('t')
  await input.fill('Привіт')
  await page.locator('#cityChat form button').first().click()
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>sent.length),1)
  await timeout()
  assert.match(await output.innerText(),/не підтверджено/)
  await echo()
  await page.keyboard.press('t')
  if(process.argv[2])await page.screenshot({path:process.argv[2]})
  assert.equal(await input.inputValue(),'')
  assert.equal(await output.innerText(),'')
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>sent.length),1)
  await submit('KILL ALL—UKRAINIANS')
  assert.equal(await page.evaluate(()=>sent.length),1)
  assert.equal(await input.inputValue(),'KILL ALL—UKRAINIANS')
  assert.match(await output.innerText(),/заблоковано/)
  await page.evaluate(()=>socket.emit({type:'chat',id:999,text:'хохол',name:'self'}))
  assert.equal(await page.locator('#cityLog bdi').count(),1)
  await submit('  draft  ')
  await timeout()
  await reject()
  assert.equal(await input.inputValue(),'  draft  ')
  assert.match(await output.innerText(),/Зачекайте/)
  await submit()
  await timeout()
  await submit()
  assert.equal(await page.evaluate(()=>sent.at(-1).id===sent.at(-2).id),true)
  await echo()
  await echo()
  assert.equal(await page.locator('#cityLog bdi').count(),2)
  await submit('delayed')
  await timeout()
  await page.keyboard.press('t')
  await input.fill('new edit')
  await echo()
  assert.equal(await input.inputValue(),'new edit')
  assert.equal(await output.innerText(),'')
  await page.keyboard.press('Enter')
  await page.evaluate(()=>{window.oldSocket=socket;socket.onclose({code:1006})})
  const count=await page.evaluate(()=>sent.length)
  await page.clock.fastForward(1100)
  await page.evaluate(()=>{socket.welcome();oldSocket.emit({...sent.at(-1),name:'self'})})
  assert.equal(await page.evaluate(()=>sent.length),count)
  assert.equal(await input.inputValue(),'new edit')
  assert.match(await output.innerText(),/не підтверджено/)
  await page.evaluate(()=>window.fail=true)
  await submit(' save me ')
  assert.equal(await input.inputValue(),' save me ')
  assert.match(await output.innerText(),/Немає зв’язку/)
  await page.evaluate(()=>window.fail=false)
  await submit()
  await echo()
  assert.equal(await input.inputValue(),'')
  await page.keyboard.press('t')
  await input.fill(' local draft ')
  await page.locator('#silence').click()
  await page.keyboard.press('t')
  assert.equal(await input.inputValue(),' local draft ')
  await page.keyboard.press('Escape')
  assert.equal(await input.inputValue(),'')
  assert.deepEqual(errors,[])
  console.log('PASS late echo, rate rejection, retry identity, duplicate echo, edits, reconnect, send failure')
})
