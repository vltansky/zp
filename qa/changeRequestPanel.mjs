import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Mount the controls, chat and change-request panel in Chrome without the renderer.
// Usage: node qa/changeRequestPanel.mjs [screenshot.png]
const pixel='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
const assets={name:'assets',setup(b){
  b.onLoad({filter:/\.(jpg|png|webp|mp3|glb)$/},()=>({contents:pixel,loader:'text'}))
}}
const bundle=await build({stdin:{contents:`
  import {Controls} from './src/control.ts'
  import {cityChat} from './src/cityChat.ts'
  import {menuReady} from './src/menu.ts'
  import {changeRequestPanel} from './src/changeRequestPanel.ts'
  const place={id:'test',name:'Запоріжжя',p:[0,0]}
  const world={cells:new Map(),city:{bounds:[0,0,100,100],places:[place],buildings:[]},street:()=>({edge:{r:{name:'вулиця Правди'}}})}
  const player={drive:true,model:0,x:74.8,z:-111.18,yaw:Math.PI/2,world}
  window.controls=new Controls(player,{set(){},weather:'Clear'},()=>{},()=>{},place,['Таврія'],{},{})
  cityChat(controls,()=>{},()=>{}).status('Онлайн',true)
  changeRequestPanel(controls,['Таврія'])
  menuReady()
`,resolveDir:process.cwd()},plugins:[assets],bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[],posts=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',async route=>{
    const request=route.request()
    if(request.url().startsWith('https://requests.example/')){
      posts.push(JSON.parse(request.postData()))
      return route.fulfill({status:201,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"ok":true,"id":7}'})
    }
    route.fulfill({contentType:'text/html',body:'<canvas id="game"></canvas><div id="ui"></div>'})
  })
  // A scripted recognizer stands in for the browser's speech service.
  await page.addInitScript(()=>{
    window.SpeechRecognition=window.webkitSpeechRecognition=class{
      start(){window.recognizer=this}
      stop(){setTimeout(()=>this.onend?.())}
      abort(){}
    }
  })
  await page.goto('http://localhost/zp/?qa&requests=https://requests.example')
  await page.addStyleTag({content:await readFile('src/game.css','utf8')})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  assert.deepEqual(errors,[])
  const k=page.keyboard
  const keys=()=>page.evaluate(()=>[...controls.keys])
  const open=()=>page.evaluate(()=>document.getElementById('changeRequest').open)
  const text=page.locator('#changeRequest textarea')

  await k.down('w')
  assert.deepEqual(await keys(),['KeyW'])
  const prevented=await page.evaluate(()=>{
    const e=new KeyboardEvent('keydown',{code:'Tab',key:'Tab',bubbles:true,cancelable:true})
    document.body.dispatchEvent(e)
    return e.defaultPrevented
  })
  assert.equal(prevented,true,'Tab does not move focus')
  assert.equal(await open(),true)
  assert.deepEqual(await keys(),[],'held W released')
  assert.equal(await page.evaluate(()=>controls.paused),true)
  await k.up('w')
  assert.equal(await page.evaluate(()=>document.activeElement.tagName),'TEXTAREA')
  assert.match(await page.locator('#changeRequest .spot').textContent(),/^вулиця Правди · авто Таврія · x 75, z -111 · 47\.85100, 35\.11100$/)
  await k.type('Тут бракує лавки mvt')
  assert.deepEqual(await keys(),[],'typing does not drive')
  assert.equal(await page.evaluate(()=>document.querySelector('#places').open),false,'M typed, map stays shut')
  assert.equal(await page.locator('#cityChat form').isHidden(),true,'T typed, chat stays shut')
  await k.press('Escape')
  assert.equal(await open(),false)
  assert.equal(await page.evaluate(()=>controls.paused),false)
  assert.equal(await page.evaluate(()=>document.getElementById('cityMenu').open),false,'Escape did not open the pause menu')
  assert.match(await page.evaluate(()=>localStorage.getItem('zp-change-draft')),/лавки/,'draft kept')

  // Tab toggles; the draft is restored; dictation appends.
  await k.press('Tab')
  assert.equal(await open(),true)
  assert.equal(await text.inputValue(),'Тут бракує лавки mvt')
  await text.fill('Тут бракує')
  await page.locator('#changeRequest .mic').click()
  assert.equal(await page.locator('#changeRequest .mic').getAttribute('aria-pressed'),'true')
  await page.evaluate(()=>{
    const r=window.recognizer
    r.onresult({resultIndex:0,results:[Object.assign([{transcript:'лавки'}],{isFinal:false})]})
  })
  assert.equal(await page.locator('#changeRequest .interim').textContent(),'лавки')
  await page.evaluate(()=>{
    window.recognizer.onresult({resultIndex:0,results:[Object.assign([{transcript:'лавки біля входу'}],{isFinal:true})]})
  })
  assert.equal(await text.inputValue(),'Тут бракує лавки біля входу')
  await page.locator('#changeRequest .lang').click()
  assert.equal(await page.locator('#changeRequest .lang').textContent(),'RU')
  if(process.argv[2])await page.screenshot({path:process.argv[2]})
  await k.press('Tab')
  assert.equal(await open(),false,'Tab closes')
  assert.equal(await page.locator('#changeRequest .mic').getAttribute('aria-pressed'),'false','closing stops dictation')

  // Ctrl+Enter sends the captured spot with the merged input method.
  await k.press('Tab')
  await page.locator('#changeRequest textarea').focus()
  await k.press('Control+Enter')
  await page.locator('#changeRequest output.done').waitFor({timeout:3000})
  assert.equal(await page.locator('#changeRequest output').textContent(),'Збережено! Дякуємо')
  assert.equal(posts.length,1)
  const [post]=posts
  assert.deepEqual({text:post.text,inputMethod:post.inputMethod,lang:post.lang,mode:post.mode,vehicleModel:post.vehicleModel,street:post.street,
    pos:post.pos,heading:post.heading},{text:'Тут бракує лавки біля входу',inputMethod:'mixed',lang:'ru-RU',mode:'car',vehicleModel:'Таврія',
    street:'вулиця Правди',pos:{x:74.8,z:-111.18,lat:47.851,lng:35.111},heading:90})
  assert.equal(await text.inputValue(),'')
  assert.equal(await page.evaluate(()=>localStorage.getItem('zp-change-draft')),null)
  await k.press('Escape')

  // The V chooser keeps Tab for its cards; chat keeps Tab in its field.
  await k.press('v')
  assert.equal(await page.locator('#chooser').isVisible(),true)
  await k.press('Tab')
  assert.equal(await open(),false,'chooser Tab moves between cards')
  await k.press('Escape')
  await k.press('t')
  await k.press('Tab')
  assert.equal(await open(),false,'chat field keeps Tab')
  await k.press('Escape')
  // The settings button opens the same form on touch.
  await k.press('c')
  await page.locator('#requestBtn').click()
  assert.equal(await open(),true)
  await k.press('Escape')
  assert.equal(await page.evaluate(()=>controls.paused),true,'settings still open')
  assert.deepEqual(errors,[])
  console.log('PASS change-request panel: Tab, release, draft, dictation, submit, chooser, chat, settings')
}finally{await browser.close()}
