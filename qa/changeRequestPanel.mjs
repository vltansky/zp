import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Mount the controls, chat and change-request panel in Chrome without the renderer.
// Usage: node qa/changeRequestPanel.mjs [screenshot folder]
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
  // A WebGL canvas like the game's: no preserved drawing buffer, so only a copy right after a draw holds the frame.
  const game=document.getElementById('game')
  game.width=1280;game.height=720
  const gl=game.getContext('webgl',{preserveDrawingBuffer:false})
  window.draws=0
  changeRequestPanel(controls,['Таврія'],()=>{
    window.draws++
    gl.clearColor(.2,.45,.7,1);gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,1280,240);gl.clearColor(.35,.33,.3,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST)
    return game
  })
  menuReady()
`,resolveDir:process.cwd()},plugins:[assets],bundle:true,write:false})
// Chrome's fake microphone grants getUserMedia without a prompt and feeds a tone to MediaRecorder.
const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
const shots=process.argv[2]
async function mount(viewport,init){
  const page=await browser.newPage({viewport})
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
  if(init)await page.addInitScript(init)
  await page.goto('http://localhost/zp/?qa&requests=https://requests.example'+(viewport.width<600?'&touch=1':''))
  await page.addStyleTag({content:await readFile('src/game.css','utf8')})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  assert.deepEqual(errors,[])
  return {page,errors,posts}
}
// The recorder, the text field when open, Send and the cross sit inside the visible viewport.
async function inView(page,label){
  const box=await page.evaluate(()=>{
    // Inside the window and not clipped by the dialog's own scroll box.
    const d=document.getElementById('changeRequest').getBoundingClientRect()
    const top=Math.max(0,d.top),bottom=Math.min(visualViewport?.height??innerHeight,d.bottom),left=Math.max(0,d.left),right=Math.min(innerWidth,d.right)
    return ['.take','.manual','.send','.close','textarea'].filter(q=>{
      const e=document.querySelector('#changeRequest '+q),r=e.getBoundingClientRect()
      return !e.closest('[hidden]')&&(r.top<top||r.bottom>bottom||r.left<left||r.right>right)
    })
  })
  assert.deepEqual(box,[],label+': controls cut off')
}
try{
  const {page,errors,posts}=await mount({width:1280,height:800})
  const k=page.keyboard
  const keys=()=>page.evaluate(()=>[...controls.keys])
  const open=()=>page.evaluate(()=>document.getElementById('changeRequest').open)
  const state=()=>page.locator('#changeRequest .take').getAttribute('data-state')
  const recording=()=>page.locator('#changeRequest .take[data-state=recording]').waitFor({timeout:5000})
  const text=page.locator('#changeRequest textarea')

  // The HUD chip names the key; Tab is plain focus navigation again.
  assert.equal(await page.locator('#requestHud').isVisible(),true,'desktop HUD shows the I chip')
  assert.equal(await page.locator('#requestHud kbd').textContent(),'I')
  await k.press('Tab')
  assert.equal(await open(),false,'Tab no longer opens the change request')
  await page.evaluate(()=>document.activeElement.blur())
  await k.down('w')
  assert.deepEqual(await keys(),['KeyW'])
  await k.press('i')
  assert.equal(await open(),true,'I opens the change request')
  assert.equal(await page.locator('#requestHud').isVisible(),false,'the chip hides behind the open form')
  assert.deepEqual(await keys(),[],'held W released')
  assert.equal(await page.evaluate(()=>controls.paused),true)
  await k.up('w')
  await recording()
  assert.equal(await text.isVisible(),false,'voice first: the text field waits behind its toggle')
  assert.match(await page.locator('#changeRequest .spot').textContent(),/^вулиця Правди · авто Таврія · x 75, z -111 · 47\.85100, 35\.11100$/)
  await page.waitForFunction(()=>/^0:0[1-9] \/ 1:00$/.test(document.querySelector('#changeRequest .timer').textContent))
  // The panel says what it is for, what to report and what travels with the request, without pushing the controls away.
  const about=await page.locator('#changeRequest').evaluate(d=>d.querySelector('header').textContent+' '+d.querySelector('.about').textContent)
  for(const phrase of [/Запоріжжя 2015–2016 років/,/двори/,/вивіски/,/баги/,/переглядаємо кожен запит/,/Голос записується одразу/,/координати/,/знімок кадру/,/надішлеться/])
    assert.match(about,phrase)
  assert.equal(await page.getAttribute('#changeRequest','aria-describedby'),'changeAbout')
  await inView(page,'desktop')
  if(shots)await page.screenshot({path:shots+'/desktop-recording.png'})
  assert.deepEqual(await page.evaluate(()=>{const f=document.querySelector('#changeRequest form'),d=f.parentElement;return [f.scrollWidth<=f.clientWidth,d.scrollLeft]}),[true,0],
    'nothing in the panel overflows sideways')
  await k.type('mvti')
  assert.deepEqual(await keys(),[],'keys do not drive')
  assert.equal(await open(),true,'I inside the form does not close it')
  assert.equal(await page.evaluate(()=>document.querySelector('#places').open),false,'M pressed, map stays shut')
  assert.equal(await page.locator('#cityChat form').isHidden(),true,'T pressed, chat stays shut')
  await k.press('Escape')
  assert.equal(await open(),false)
  assert.equal(await page.locator('#changeRequest .shot').isVisible(),false,'the cancelled picture is dropped')
  assert.equal(await page.evaluate(()=>controls.paused),false)
  assert.equal(await page.evaluate(()=>document.getElementById('cityMenu').open),false,'Escape did not open the pause menu')
  await page.waitForTimeout(100)
  assert.equal(await state(),'idle','Escape stops and drops the recording')
  assert.equal(posts.length,0,'Escape sends nothing')

  // A Ukrainian or Russian layout reports the same physical key.
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'ш',code:'KeyI',bubbles:true,cancelable:true})))
  assert.equal(await open(),true,'і/ш on the I key opens it')
  await k.press('Escape')
  await k.press('Shift+I')
  assert.equal(await open(),true,'Shift+I while running opens it')
  await k.press('Escape')
  for(const key of ['Control+i','Alt+i'])await k.press(key)
  assert.equal(await open(),false,'Ctrl and Alt with I do nothing')

  // Enter while recording: stop, finalize, send audio, text and metadata, close, toast.
  await k.press('i')
  await recording()
  await page.locator('#changeRequest .manual').click()
  assert.equal(await page.evaluate(()=>document.activeElement.tagName),'TEXTAREA')
  await k.type('Тут бракує лавки mvt')
  await k.press('Shift+Enter')
  await k.type('біля входу')
  assert.equal(await text.inputValue(),'Тут бракує лавки mvt\nбіля входу','Shift+Enter is a new line')
  await k.type(' iIіш')
  assert.equal(await open(),true,'typing i, I, і and ш keeps the form open')
  assert.equal(await text.inputValue(),'Тут бракує лавки mvt\nбіля входу iIіш')
  for(let n=0;n<5;n++)await k.press('Backspace')
  assert.equal(await state(),'recording','typing does not stop the recording')
  assert.deepEqual(await keys(),[],'typing does not drive')
  await page.waitForTimeout(1300)
  if(shots)await page.screenshot({path:shots+'/desktop-recording-text.png'})
  assert.equal(await page.locator('#changeRequest .shot').isVisible(),true,'a thumbnail shows the attached picture')
  await k.press('Enter')
  await page.waitForFunction(()=>!document.getElementById('changeRequest').open,null,{timeout:5000})
  assert.equal(posts.length,1)
  const [post]=posts
  // The picture is the drawn frame, copied before the panel opened, within the Wix budget.
  assert.match(post.screenshot.dataUrl,/^data:image\/jpeg;base64,\/9j\//)
  assert.deepEqual(Object.keys(post.screenshot),['dataUrl','mime','sizeBytes'])
  assert.ok(post.screenshot.sizeBytes>500&&post.screenshot.sizeBytes<80_000,String(post.screenshot.sizeBytes))
  assert.ok(Buffer.byteLength(JSON.stringify(post))<450_000)
  const colors=await page.evaluate(async url=>{
    const img=new Image();img.src=url;await img.decode()
    const c=new OffscreenCanvas(img.width,img.height),ctx=c.getContext('2d');ctx.drawImage(img,0,0)
    return {size:[img.width,img.height],sky:[...ctx.getImageData(10,10,1,1).data],ground:[...ctx.getImageData(10,img.height-10,1,1).data]}
  },post.screenshot.dataUrl)
  assert.deepEqual(colors.size,[720,405])
  assert.ok(Math.abs(colors.sky[2]-179)<12&&Math.abs(colors.ground[0]-89)<12,'sky and ground of the drawn frame: '+JSON.stringify(colors))
  if(shots)await (await import('node:fs/promises')).writeFile(shots+'/harness-captured.jpg',Buffer.from(post.screenshot.dataUrl.split(',')[1],'base64'))
  assert.deepEqual({text:post.text,inputMethod:post.inputMethod,lang:post.lang,mode:post.mode,vehicleModel:post.vehicleModel,street:post.street,
    pos:post.pos,heading:post.heading},{text:'Тут бракує лавки mvt\nбіля входу',inputMethod:'mixed',lang:'uk-UA',mode:'car',vehicleModel:'Таврія',
    street:'вулиця Правди',pos:{x:74.8,z:-111.18,lat:47.851,lng:35.111},heading:90})
  assert.match(post.audio.dataUrl,/^data:audio\/webm;base64,./)
  assert.equal(post.audio.mime,'audio/webm')
  assert.ok(post.audio.durationSec>=1&&post.audio.durationSec<5,String(post.audio.durationSec))
  assert.ok(post.audio.sizeBytes>0)
  assert.equal(await page.locator('#toast').textContent(),'Запит надіслано. Дякуємо!')
  if(shots)await page.screenshot({path:shots+'/desktop-sent-toast.png'})
  assert.equal(await page.evaluate(()=>controls.paused),false,'back to the game')
  assert.equal(await page.evaluate(()=>localStorage.getItem('zp-change-draft')),null)

  // Stop by hand, preview, re-record, then Enter sends at once.
  await k.press('i')
  await recording()
  await page.waitForTimeout(1100)
  await page.locator('#changeRequest .rec').click()
  await page.locator('#changeRequest .clip audio').waitFor()
  assert.equal(await state(),'ready')
  if(shots)await page.screenshot({path:shots+'/desktop-stopped.png'})
  await page.locator('#changeRequest .again').click()
  await recording()
  await page.waitForTimeout(1100)
  await page.locator('#changeRequest .rec').click()
  await page.locator('#changeRequest .take[data-state=ready]').waitFor()
  await k.press('Enter')
  await page.waitForFunction(()=>!document.getElementById('changeRequest').open)
  assert.equal(posts.length,2)
  assert.equal(posts[1].inputMethod,'voice')

  // Dictation still fills the optional text; Escape closes and stops it.
  await k.press('i')
  await page.locator('#changeRequest .manual').click()
  await text.fill('Тут бракує')
  await page.locator('#changeRequest .mic').click()
  assert.equal(await page.locator('#changeRequest .mic').getAttribute('aria-pressed'),'true')
  await page.evaluate(()=>{
    window.recognizer.onresult({resultIndex:0,results:[Object.assign([{transcript:'лавки біля входу'}],{isFinal:true})]})
  })
  assert.equal(await text.inputValue(),'Тут бракує лавки біля входу')
  await page.locator('#changeRequest .lang').click()
  assert.equal(await page.locator('#changeRequest .lang').textContent(),'RU')
  await k.press('Tab')
  assert.equal(await open(),true,'Tab walks the form instead of closing it')
  await k.press('Escape')
  assert.equal(await open(),false,'Escape closes')
  assert.equal(await page.locator('#changeRequest .mic').getAttribute('aria-pressed'),'false','closing stops dictation')
  assert.match(await page.evaluate(()=>localStorage.getItem('zp-change-draft')),/лавки/,'typed draft kept')
  await page.locator('#requestHud').click()
  assert.equal(await open(),true,'the HUD chip opens it too')
  assert.equal(await text.isVisible(),true,'a draft reopens the text field')
  await text.fill('')
  await k.press('Escape')

  // The V chooser keeps its keys; chat keeps I in its field.
  await k.press('v')
  assert.equal(await page.locator('#chooser').isVisible(),true)
  await k.press('i')
  assert.equal(await open(),false,'I in the chooser does not open the form')
  await k.press('Escape')
  await k.press('t')
  await k.press('i')
  assert.equal(await open(),false,'chat field keeps I')
  assert.match(await page.locator('#message').inputValue(),/i$/,'I types into the chat')
  await k.press('Escape')
  // The settings button opens the same form, recording.
  await k.press('c')
  await page.locator('#requestBtn').click()
  assert.equal(await open(),true)
  await recording()
  await k.press('Escape')
  assert.equal(await page.evaluate(()=>controls.paused),true,'settings still open')
  assert.equal(posts.length,2)
  assert.deepEqual(errors,[])

  // No microphone: a short note, the text field opens with focus, Enter sends the text.
  const denied=await mount({width:390,height:760},()=>{
    navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('denied','NotAllowedError'))
  })
  const d=denied.page
  await d.evaluate(()=>document.getElementById('requestBtn').click())
  await d.locator('#changeRequest output.error').waitFor()
  assert.equal(await d.locator('#changeRequest output').textContent(),'Немає доступу до мікрофона. Дозвольте його в налаштуваннях браузера')
  assert.equal(await d.evaluate(()=>document.activeElement.tagName),'TEXTAREA')
  await d.keyboard.type('Немає світлофора')
  if(shots)await d.screenshot({path:shots+'/mobile-denied.png'})
  await d.keyboard.press('Enter')
  await d.waitForFunction(()=>!document.getElementById('changeRequest').open)
  assert.deepEqual(denied.posts.map(p=>[p.text,p.inputMethod,!!p.audio,p.screenshot?.mime]),[['Немає світлофора','text',false,'image/jpeg']])
  assert.deepEqual(denied.errors,[])

  const mobile=await mount({width:390,height:760})
  await mobile.page.evaluate(()=>document.getElementById('requestBtn').click())
  await mobile.page.locator('#changeRequest .take[data-state=recording]').waitFor()
  await inView(mobile.page,'phone')
  if(shots){
    await mobile.page.waitForTimeout(1200)
    await mobile.page.screenshot({path:shots+'/mobile-recording.png'})
  }
  // A small phone with the keyboard up leaves about 400 px: the explanation scrolls, the field and Send stay.
  await mobile.page.setViewportSize({width:360,height:400})
  await mobile.page.locator('#changeRequest .manual').click()
  await mobile.page.locator('#changeRequest textarea').focus()
  await inView(mobile.page,'phone with keyboard')
  if(shots)await mobile.page.screenshot({path:shots+'/mobile-keyboard.png'})
  assert.deepEqual(mobile.errors,[])
  console.log('PASS change-request panel: explains itself, controls stay on screen on desktop and phones, I and the HUD chip capture the frame and record, Tab stays focus navigation, i types in the form, Enter sends voice, text and picture, Escape drops, stop/re-record, dictation, mic denied, chooser, chat, settings')
}finally{await browser.close()}
