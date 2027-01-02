import {useTestMicrophone} from './testMicrophone.mjs'
import assert from 'node:assert/strict'
import {launch} from './harness.mjs'
import {mount as mountSource} from './mount.mjs'

// Mount the controls, chat and change-request panel in Chrome without the renderer.
// Usage: node qa/changeRequestPanel.mjs [screenshot folder]
const source=`
  import {PerspectiveCamera} from 'three'
  import {Controls} from './src/control.ts'
  import {cityChat} from './src/cityChat.ts'
  import {menuReady} from './src/menu.ts'
  import {carNames,selectCar} from './src/carChoice.ts'
  import {changeRequestPanel} from './src/changeRequestPanel.ts'
  const place={id:'test',name:'Запоріжжя',p:[0,0]}
  const world={cells:new Map(),city:{bounds:[0,0,100,100],places:[place],buildings:[]},street:()=>({edge:{r:{name:'вулиця Правди'}}})}
  const garage=['VAZ-2107','ВАЗ-2109','Таврія','Daewoo Nexia','ЗАЗ-968М','ЗАЗ-965','Daewoo Lanos']
  const player={drive:true,model:2,x:74.8,z:-111.18,yaw:Math.PI/2,world}
  window.chooseCar=i=>selectCar(player,i)
  window.controls=new Controls(player,{set(){},weather:'Clear'},()=>{},()=>{},place,carNames(garage),new PerspectiveCamera(),{})
  cityChat(controls,()=>{},()=>{}).status('Онлайн',true)
  // A WebGL canvas like the game's: no preserved drawing buffer, so only a copy right after a draw holds the frame.
  const game=document.getElementById('game')
  game.width=1280;game.height=720
  const gl=game.getContext('webgl',{preserveDrawingBuffer:false})
  window.draws=0
  changeRequestPanel(controls,garage,()=>{
    window.draws++
    gl.clearColor(.2,.45,.7,1);gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,1280,240);gl.clearColor(.35,.33,.3,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST)
    return game
  })
  menuReady()
`
// Chrome's fake microphone grants getUserMedia without a prompt and feeds a tone to MediaRecorder.
const browser=await launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
const shots=process.argv[2]
async function mount(viewport,init=useTestMicrophone){
  const posts=[]
  const {page,errors,reload}=await mountSource(browser,source,{viewport,
    query:'qa&requests=https://requests.example'+(viewport.width<600?'&touch=1':''),
    route(request){
      if(!request.url().startsWith('https://requests.example/'))return
      posts.push(JSON.parse(request.postData()))
      return {status:201,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"ok":true,"id":7}'}
    },
    init:[init]})
  assert.deepEqual(errors,[])
  return {page,errors,posts,reload}
}
// The mode switch, the recorder, the text field when shown, Send and the cross sit inside the visible viewport.
async function inView(page,label){
  const box=await page.evaluate(()=>{
    // Inside the window and not clipped by the dialog's own scroll box.
    const d=document.getElementById('changeRequest').getBoundingClientRect()
    const top=Math.max(0,d.top),bottom=Math.min(visualViewport?.height??innerHeight,d.bottom),left=Math.max(0,d.left),right=Math.min(innerWidth,d.right)
    return ['.modes','.take','.send','.close','textarea'].filter(q=>{
      const e=document.querySelector('#changeRequest '+q),r=e.getBoundingClientRect()
      return !e.closest('[hidden]')&&(r.top<top||r.bottom>bottom||r.left<left||r.right>right)
    })
  })
  assert.deepEqual(box,[],label+': controls cut off')
}
try{
  const {page,errors,posts,reload}=await mount({width:1280,height:800})
  const k=page.keyboard
  const keys=()=>page.evaluate(()=>[...controls.keys])
  const open=()=>page.evaluate(()=>document.getElementById('changeRequest').open)
  const state=()=>page.locator('#changeRequest .take').getAttribute('data-state')
  const recording=()=>page.locator('#changeRequest .take[data-state=recording]').waitFor({timeout:5000})
  const text=page.locator('#changeRequest textarea')
  const pick=m=>page.locator(`#changeRequest .modes [data-mode=${m}]`).click()
  const stored=()=>page.evaluate(()=>localStorage.getItem('zp-change-mode'))

  // Both layouts keep the invitation on screen while playing.
  assert.ok(await page.locator('#requestHud').isVisible(),'the default HUD invites feedback')
  await k.press('c')
  await page.locator('#fullHud').check()
  await k.press('Escape')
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
  await page.waitForTimeout(300)
  assert.equal(await text.isVisible(),true,'text by default')
  assert.equal(await page.evaluate(()=>document.activeElement.tagName),'TEXTAREA','the text field is focused')
  assert.equal(await page.locator('#changeRequest .modes [aria-pressed=true]').textContent(),'Текст')
  assert.deepEqual(await page.locator('#changeRequest .modes button').allTextContents(),['Текст','Голос'])
  assert.deepEqual(await page.locator('#changeRequest .modes button:visible').allTextContents(),['Голос'],'only the other way is offered')
  assert.equal(await state(),'idle','the default form does not record')
  assert.equal(await page.evaluate(()=>window.micRequests??0),0,'the default form does not ask for the microphone')
  assert.equal(await stored(),null,'the default itself is not a pick')
  await inView(page,'desktop text by default')
  if(shots)await page.screenshot({path:shots+'/desktop-default-text.png'})
  await pick('voice')
  assert.equal(await stored(),'voice','voice is remembered')
  await recording()
  assert.equal(await text.isVisible(),false,'voice hides the text field')
  assert.equal(await page.locator('#changeRequest .modes [aria-pressed=true]').textContent(),'Голос')
  assert.match(await page.locator('#changeRequest .exact').textContent(),/^вулиця Правди · авто Таврія · x 75, z -111 · 47\.85100, 35\.11100$/)
  assert.equal(await page.locator('#changeRequest .spot').textContent(),'вулиця Правди')
  await page.waitForFunction(()=>/^0:0[1-9] \/ 1:00$/.test(document.querySelector('#changeRequest .timer').textContent))
  // The panel says what it is for, that the request is public, and what else travels with it, without pushing the controls away.
  const about=await page.locator('#changeRequest').evaluate(d=>d.querySelector('header').textContent+' '+d.querySelector('.public').textContent+' '+d.querySelector('.more').textContent)
  for(const phrase of [/Запоріжжі 2015–2016 років/,/Чого бракує/,/публічним/,/GitHub/,/без вашого імені/,/Не називайте себе/,/Напрямок погляду/,/не публікуються/,/надішлеться/])
    assert.match(about,phrase)
  // A nickname is named in the notice before it is published, and the sent request carries the same one.
  await k.press('Escape')
  await page.evaluate(()=>localStorage.setItem('zp-nick','Козак_1'))
  await k.press('i')
  const signed=await page.locator('#changeRequest .public').textContent()
  assert.match(signed,/нікнейм Козак_1 побачать усі на GitHub\. /)
  assert.doesNotMatch(signed,/без вашого імені/)
  await recording()
  assert.equal(await page.locator('#changeRequest .public').isVisible(),true,'the public notice is always on screen')
  assert.equal(await page.locator('#changeRequest kbd').allTextContents().then(k=>k.join()),'Esc,Enter','no gamepad, no A/B')
  assert.equal(await page.locator('#changeRequest .count').isVisible(),false,'the counter waits for long text')
  for(const gone of ['.mic','.lang','.manual','.interim'])assert.equal(await page.locator('#changeRequest '+gone).count(),0,gone+' is gone')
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

  // Reload restores the player's choice of voice, and then of text.
  const openHud=()=>page.evaluate(()=>document.getElementById('requestHud').click())
  await reload()
  await openHud()
  await recording()
  assert.equal(await page.locator('#changeRequest .modes [aria-pressed=true]').textContent(),'Голос','voice survives a reload')
  await pick('text')
  await k.press('Escape')
  await reload()
  await openHud()
  assert.equal(await text.isVisible(),true,'text survives a reload')
  await page.waitForTimeout(200)
  assert.equal(await page.evaluate(()=>window.micRequests??0),0)
  await pick('voice')
  await recording()
  await k.press('Escape')
  await page.waitForTimeout(300)

  // Switching to «Текст» after a real take stops it and keeps the clip; text and voice go together.
  await k.press('i')
  await recording()
  await page.waitForTimeout(2300)
  await pick('text')
  assert.equal(await page.evaluate(()=>document.activeElement.tagName),'TEXTAREA')
  assert.equal(await stored(),'text','the picked mode is remembered')
  await k.type('Тут бракує лавки mvt')
  await k.press('Shift+Enter')
  await k.type('біля входу')
  assert.equal(await text.inputValue(),'Тут бракує лавки mvt\nбіля входу','Shift+Enter is a new line')
  await k.type(' iIіш')
  assert.equal(await open(),true,'typing i, I, і and ш keeps the form open')
  assert.equal(await text.inputValue(),'Тут бракує лавки mvt\nбіля входу iIіш')
  for(let n=0;n<5;n++)await k.press('Backspace')
  await page.locator('#changeRequest .take[data-state=ready]').waitFor({state:'attached'})
  assert.match(await page.locator('#changeRequest .clipChip').textContent(),/^Голосове 0:0[2-4]$/,'the clip rides along as a chip')
  assert.deepEqual(await keys(),[],'typing does not drive')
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
    pos:post.pos,heading:post.heading},{text:'Тут бракує лавки mvt\nбіля входу',inputMethod:'mixed',lang:'uk',mode:'car',vehicleModel:'Таврія',
    street:'вулиця Правди',pos:{x:74.8,z:-111.18,lat:47.851,lng:35.111},heading:90})
  assert.match(post.audio.dataUrl,/^data:audio\/webm;base64,./)
  assert.equal(post.audio.mime,'audio/webm')
  assert.ok(post.audio.durationSec>=2&&post.audio.durationSec<5,String(post.audio.durationSec))
  assert.ok(post.audio.sizeBytes>0)
  assert.equal(await page.locator('#aiOffer span').textContent(),'Запит надіслано. Дякуємо!')
  if(shots)await page.screenshot({path:shots+'/desktop-sent-toast.png'})
  assert.equal(await page.evaluate(()=>controls.paused),false,'back to the game')
  assert.equal(await page.evaluate(()=>localStorage.getItem('zp-change-draft')),null)

  // The selected Octavia borrows Nexia handling. Reports need its visible body.
  await page.evaluate(()=>window.chooseCar(9))
  // The remembered text mode opens without the microphone; «Голос» starts it.
  // Then stop by hand, preview, re-record, and Enter sends at once.
  await k.press('i')
  assert.equal(await page.evaluate(()=>document.activeElement.tagName),'TEXTAREA','text mode reopens with the field focused')
  await page.waitForTimeout(300)
  assert.equal(await state(),'idle','text mode does not record')
  await pick('voice')
  assert.equal(await stored(),'voice')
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
  assert.equal(posts[1].playerName,'Козак_1','the named nickname travels with the request')
  assert.equal(posts[1].inputMethod,'voice')
  assert.equal(posts[1].vehicleModel,'Škoda Octavia')
  await page.evaluate(()=>window.chooseCar(2))

  // «Текст» right after opening drops the automatic start; the draft survives Escape.
  await k.press('i')
  await recording()
  await pick('text')
  await page.waitForTimeout(200)
  assert.equal(await state(),'idle','a stray second of recording is dropped')
  assert.equal(await page.locator('#changeRequest .clipChip').isVisible(),false)
  await text.fill('Тут бракує лавки')
  await k.press('Tab')
  assert.equal(await open(),true,'Tab walks the form instead of closing it')
  await k.press('Escape')
  assert.equal(await open(),false,'Escape closes')
  assert.match(await page.evaluate(()=>localStorage.getItem('zp-change-draft')),/лавки/,'typed draft kept')
  await page.locator('#requestHud').click()
  assert.equal(await open(),true,'the HUD chip opens it too')
  assert.equal(await text.inputValue(),'Тут бракує лавки','the draft is back in the remembered text mode')
  // In voice mode the draft shows as a chip that leads back to the field; the picture chip drops the picture.
  await pick('voice')
  await recording()
  assert.equal(await page.locator('#changeRequest .textChip').textContent(),'Тут бракує лавки')
  if(shots)await page.screenshot({path:shots+'/desktop-voice-draft.png'})
  const photo=page.locator('#changeRequest .photoChip')
  const picker=page.waitForEvent('filechooser')
  await page.locator('#changeRequest .pickPhoto').click()
  await (await picker).setFiles({name:'photo.jpg',mimeType:'image/jpeg',buffer:Buffer.from(post.screenshot.dataUrl.split(',')[1],'base64')})
  await photo.waitFor()
  await page.locator('#changeRequest .unphoto').click()
  assert.equal(await photo.isVisible(),false)
  assert.equal(await page.locator('#changeRequest .shot').isVisible(),true)
  await page.locator('#changeRequest .unshot').click()
  assert.equal(await page.locator('#changeRequest .shot').isVisible(),false,'the picture is off this request')
  await page.locator('#changeRequest .textChip').click()
  assert.equal(await text.isVisible(),true)
  // Ctrl+V / Cmd+V keydown stays un-prevented so native browser paste runs; plain text paste stays un-prevented.
  assert.deepEqual(await page.evaluate(()=>{
    const field=document.querySelector('#changeRequest textarea')
    const ctrl=new KeyboardEvent('keydown',{key:'v',code:'KeyV',ctrlKey:true,bubbles:true,cancelable:true})
    const meta=new KeyboardEvent('keydown',{key:'v',code:'KeyV',metaKey:true,bubbles:true,cancelable:true})
    field.dispatchEvent(ctrl);field.dispatchEvent(meta)
    const plain=new DataTransfer()
    plain.setData('text/plain','додатковий текст')
    const textPaste=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:plain})
    field.dispatchEvent(textPaste)
    return [ctrl.defaultPrevented,meta.defaultPrevented,textPaste.defaultPrevented]
  }),[false,false,false],'paste shortcut and plain-text paste are left to the browser')
  // Pasting a screenshot (even with a copied filename in text/plain) attaches the photo without altering text.
  const pasteShot=async(target,colors)=>{
    return page.evaluate(async({selector,colors})=>{
      const data=new DataTransfer()
      data.setData('text/plain','Screenshot.png')
      for(const [i,color] of colors.entries()){
        if(color==='bad'){
          data.items.add(new File(['invalid'],`bad-${i}.png`,{type:'image/png'}))
          continue
        }
        const canvas=new OffscreenCanvas(180,120),ctx=canvas.getContext('2d')
        ctx.fillStyle=color;ctx.fillRect(0,0,180,120)
        data.items.add(new File([await canvas.convertToBlob()],`paste-${i}.png`,{type:'image/png'}))
      }
      const ev=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data})
      ;(selector?document.querySelector(selector):window).dispatchEvent(ev)
      return ev.defaultPrevented
    },{selector:target,colors})
  }
  assert.equal(await pasteShot('#changeRequest textarea',['#00cc44']),true,'image paste prevents filename insertion')
  await photo.waitFor()
  assert.equal(await text.inputValue(),'Тут бракує лавки','text draft stays intact after pasting a screenshot')
  if(shots)await page.screenshot({path:shots+'/desktop-pasted-photo.png'})
  // Pasting two images or a corrupt image reports the same errors as file upload.
  assert.equal(await pasteShot('#changeRequest textarea',['#00cc44','#0044cc']),true)
  await page.getByText('Виберіть одне фото',{exact:true}).waitFor()
  assert.equal(await pasteShot('#changeRequest textarea',['bad']),true)
  await page.getByText('Некоректний знімок',{exact:true}).waitFor()
  // Pasting while in voice mode (focus outside textarea) also attaches and replaces the previous photo.
  await pick('voice')
  await recording()
  assert.equal(await pasteShot('#changeRequest .take',['#0066ff']),true,'voice mode accepts clipboard screenshots too')
  await page.waitForFunction(()=>document.querySelector('#changeRequest output').textContent==='')
  assert.equal(await photo.isVisible(),true)
  await pick('text')
  await text.fill('')
  await pick('voice')
  await k.press('Escape')
  // Pasting while closed does nothing and does not carry over to the next opening.
  assert.equal(await pasteShot(null,['#00cc44']),false,'closed panel ignores paste')
  await k.press('i')
  assert.equal(await photo.isVisible(),false,'closed paste did not attach')
  await k.press('Escape')
  // Submit a request with a pasted screenshot (blue) on top of a real frame and verify the sent image.
  await k.press('i')
  await pick('text')
  await text.fill('Вставлений скріншот')
  assert.equal(await pasteShot('#changeRequest textarea',['rgb(0, 80, 255)']),true)
  await photo.waitFor()
  await k.press('Enter')
  await page.waitForFunction(()=>!document.getElementById('changeRequest').open,null,{timeout:5000})
  assert.equal(posts.length,3)
  const pastedCombined=await page.evaluate(async url=>{
    const img=new Image();img.src=url;await img.decode()
    const ctx=new OffscreenCanvas(img.width,img.height).getContext('2d')
    ctx.drawImage(img,0,0)
    return [img.width,img.height,...ctx.getImageData(360,405+60,1,1).data.slice(0,3)]
  },posts[2].screenshot.dataUrl)
  assert.deepEqual(pastedCombined.slice(0,2),[720,405+120])
  assert.ok(pastedCombined[4]>240&&pastedCombined[2]<20,'the pasted blue screenshot follows the game frame: '+JSON.stringify(pastedCombined))
  // Restore remembered voice mode for the settings check below.
  await k.press('i')
  await pick('voice')
  await recording()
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
  assert.equal(posts.length,3)
  assert.deepEqual(errors,[])

  // No microphone: a short note, the form falls back to text with focus for this time only, Enter sends the text.
  const denied=await mount({width:390,height:760},()=>{
    navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('denied','NotAllowedError'))
  })
  const d=denied.page
  await d.evaluate(()=>document.getElementById('requestBtn').click())
  assert.equal(await d.locator('#changeRequest textarea').isVisible(),true)
  assert.equal(await d.locator('#changeRequest output.error').count(),0,'default text does not touch a denied microphone')
  await d.locator('#changeRequest .modes [data-mode=voice]').click()
  await d.locator('#changeRequest output.error').waitFor()
  assert.equal(await d.locator('#changeRequest output').textContent(),'Немає доступу до мікрофона. Дозвольте його в налаштуваннях браузера')
  assert.equal(await d.evaluate(()=>document.activeElement.tagName),'TEXTAREA')
  assert.equal(await d.evaluate(()=>localStorage.getItem('zp-change-mode')),'voice','the fallback does not overwrite the player\'s pick')
  await d.keyboard.type('Немає світлофора')
  if(shots)await d.screenshot({path:shots+'/mobile-denied.png'})
  await d.locator('#changeRequest input[type=file]').setInputFiles({name:'bad.png',mimeType:'image/png',buffer:Buffer.from('invalid')})
  await d.getByText('Некоректний знімок',{exact:true}).waitFor()
  await d.locator('#changeRequest textarea').evaluate(async field=>{
    const canvas=new OffscreenCanvas(200,150),ctx=canvas.getContext('2d')
    ctx.fillStyle='red';ctx.fillRect(0,0,200,150)
    const dataTransfer=new DataTransfer()
    dataTransfer.items.add(new File([await canvas.convertToBlob()],'test.png',{type:'image/png'}))
    field.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}))
  })
  await d.locator('#changeRequest .photoChip').waitFor()
  await d.keyboard.press('Enter')
  await d.waitForFunction(()=>!document.getElementById('changeRequest').open)
  assert.deepEqual(denied.posts.map(p=>[p.text,p.inputMethod,!!p.audio,p.screenshot?.mime]),[['Немає світлофора','text',false,'image/jpeg']])
  const combined=await d.evaluate(async url=>{
    const img=new Image()
    img.src=url
    await img.decode()
    const ctx=new OffscreenCanvas(img.width,img.height).getContext('2d')
    ctx.drawImage(img,0,0)
    return [img.width,img.height,ctx.getImageData(360,480,1,1).data[0]]
  },denied.posts[0].screenshot.dataUrl)
  assert.deepEqual(combined.slice(0,2),[720,405+150])
  assert.ok(combined[2]>245,'the red photo follows the screenshot')
  assert.deepEqual(denied.errors,[])

  const mobile=await mount({width:390,height:760})
  await mobile.page.evaluate(()=>document.getElementById('requestBtn').click())
  assert.equal(await mobile.page.locator('#changeRequest textarea').isVisible(),true,'phones open in text mode too')
  await mobile.page.waitForTimeout(200)
  assert.equal(await mobile.page.evaluate(()=>window.micRequests??0),0)
  await inView(mobile.page,'phone text by default')
  await mobile.page.locator('#changeRequest .modes [data-mode=voice]').click()
  await mobile.page.locator('#changeRequest .take[data-state=recording]').waitFor()
  const era=mobile.page.locator('#changeRequest .lead')
  assert.ok(await era.isVisible())
  assert.match(await era.textContent(),/2015–2016/)
  await inView(mobile.page,'phone')
  if(shots){
    await mobile.page.waitForTimeout(1200)
    await mobile.page.screenshot({path:shots+'/mobile-recording.png'})
  }
  // A small phone with the keyboard up leaves about 400 px: the explanation scrolls, the field and Send stay.
  await mobile.page.setViewportSize({width:360,height:400})
  await mobile.page.locator('#changeRequest .modes [data-mode=text]').click()
  await mobile.page.locator('#changeRequest textarea').focus()
  await inView(mobile.page,'phone with keyboard')
  if(shots)await mobile.page.screenshot({path:shots+'/mobile-keyboard.png'})
  assert.deepEqual(mobile.errors,[])
  console.log('PASS change-request panel: explains itself, controls stay on screen on desktop and phones, I and the HUD chip capture the frame and open text by default, Tab stays focus navigation, i types in the form, Enter sends voice, text and picture, Escape drops, remembered Голос/Текст with stray-take drop, stop/re-record, chips, public notice, mic denied, chooser, chat, settings')
}finally{await browser.close()}
