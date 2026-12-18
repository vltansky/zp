import {chromium} from 'playwright'
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Exercise the real composer and wire callbacks without a city load or a network connection.
const bundle=await build({entryPoints:['src/multiplayer.ts'],bundle:true,write:false,globalName:'game'})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:700,height:350}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<div id="ui"></div>'}))
  await page.goto('http://localhost/zp/?qa&multiplayer=local')
  await page.addStyleTag({content:await readFile('src/game.css','utf8')})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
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
    game.multiplayer({keys:new Set(),toast(){}},{add(){}})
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
  await submit('Привіт')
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
}finally{await browser.close()}
