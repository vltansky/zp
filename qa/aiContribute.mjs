import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {launch} from './harness.mjs'
import {mount as mountSource} from './mount.mjs'

// «Do it with ChatGPT»: from the request form, and the card when the change is accepted, on a computer and a phone. Nothing leaves the page.
// Usage: node qa/aiContribute.mjs [screenshot folder]
const source=`
  import {PerspectiveCamera} from 'three'
  import {Controls} from './src/control.ts'
  import {menuReady} from './src/menu.ts'
  import {changeRequestPanel} from './src/changeRequestPanel.ts'
  import {changeAccepted} from './src/changeAccepted.ts'
  const place={id:'test',name:'Запоріжжя',p:[0,0]}
  const world={cells:new Map(),city:{bounds:[0,0,100,100],places:[place],buildings:[]},street:()=>({edge:{r:{name:'вулиця Правди'}}})}
  const player={drive:true,model:0,x:74.8,z:-111.18,yaw:Math.PI/2,world}
  window.controls=new Controls(player,{set(){},weather:'Clear'},()=>{},()=>{},place,['Таврія'],new PerspectiveCamera(),{})
  changeRequestPanel(controls,['Таврія'])
  menuReady()
  window.jumps=[]
  window.watchChanges=()=>changeAccepted(controls,p=>{jumps.push(p.target);throw Error('The test city has no streets')})
`
const code='0123456789abcdef0123456789abcdef',id='2af74f10-241b-4e78-ba5b-96e99eb6d6c2',note='Тут бракує лавки біля входу'
const browser=await launch(),shots=process.argv[2]
// The page keeps what would go to the clipboard and the opened links.
function stub(){
  window.copied=[];window.followed=[]
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{if(window.noClipboard)throw new Error('denied');window.copied.push(t)}}})
  addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(a&&!e.defaultPrevented){window.followed.push(a.href);e.preventDefault()}})
  localStorage.setItem('zp-nick','Козак_1')
}
async function check(label,viewport,touch){
  const posts=[],codes=[],asked=[]
  let liveAt=1
  let accepting=true
  let reply={status:201,body:JSON.stringify({ok:true,id})}
  const {page,errors}=await mountSource(browser,source,{viewport,hasTouch:touch,deviceScaleFactor:shots?2:1,init:[stub],
    query:'qa&requests=https://requests.example&changes=https://changes.example'+(touch?'&touch=1':''),
    route(request){
      if(request.url()==='https://changes.example/code'){
        if(request.method()==='POST')codes.push(JSON.parse(request.postData()))
        return {status:accepting?201:503,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'content-type'},body:JSON.stringify(accepting?{ok:true,code}:{ok:false})}
      }
      if(request.url()==='https://changes.example/mine'){
        if(request.method()==='POST')asked.push(JSON.parse(request.postData()).receipts)
        return {contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'content-type'},body:JSON.stringify({ok:true,live:(asked.at(-1)??[]).map(r=>({r,at:liveAt}))})}
      }
      if(!request.url().startsWith('https://requests.example/'))return
      posts.push(JSON.parse(request.postData()))
      return {contentType:'application/json',headers:{'access-control-allow-origin':'*'},...reply}
    }})
  const shot=name=>shots&&page.screenshot({path:`${shots}/${label}-${name}.png`})
  const sheet=page.locator('#aiSheet'),form=page.locator('#changeRequest')
  const open=()=>sheet.evaluate(d=>d.open)
  const start=()=>page.evaluate(()=>document.getElementById('requestHud').click())
  const fits=async()=>assert.deepEqual(await sheet.evaluate(d=>{
    const r=d.getBoundingClientRect(),wide=[...d.querySelectorAll('*')].filter(e=>e.checkVisibility()&&e.getBoundingClientRect().right>r.right+.5).map(e=>e.className||e.tagName)
    return {wide,inside:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}
  }),{wide:[],inside:true},label+': the sheet fits')
  const offer=page.locator('#aiOffer'),write=async text=>{await start();await form.locator('textarea').fill(text);await page.keyboard.press('Enter')}
  // A failed send keeps the form and offers nothing.
  reply={status:400,body:'{"ok":false}'}
  await write(note)
  await form.getByText('Повторити',{exact:true}).waitFor()
  assert.equal(await offer.isVisible(),false,'a failed note offers nothing')
  reply={status:201,body:JSON.stringify({ok:true,id})}
  await form.locator('.send').click()
  await offer.waitFor()
  assert.equal(await page.evaluate(()=>controls.paused),false,'the line does not stop the game')
  assert.match(await offer.textContent(),/Запит надіслано\. Дякуємо!/)
  await shot('offer')
  const edge=await offer.boundingBox()
  assert.ok(edge.x>=0&&edge.x+edge.width<=viewport.width,label+': the line fits')
  // The card of a race or a match stands in the same place on a phone.
  const news=()=>page.evaluate(()=>{const n=document.getElementById('news');return n&&getComputedStyle(n).visibility})
  assert.equal(await news(),touch?'hidden':'visible',label+': the event card waits for the line')
  await offer.waitFor({state:'hidden',timeout:12000})
  assert.equal(await news(),'visible',label+': the event card is back')
  await page.keyboard.press('l')
  assert.equal(await open(),false,'L means nothing once the line is gone')
  await write(note)
  await offer.waitFor()
  accepting=false
  if(touch)await offer.locator('button').tap()
  else await page.keyboard.press('l')
  await sheet.waitFor()
  assert.equal(await offer.isVisible(),false)
  assert.equal(posts.length,3)
  assert.equal(posts[2].text,note)
  assert.equal(await form.evaluate(d=>d.open),false)
  assert.equal(await page.evaluate(()=>controls.paused),true,'the game waits behind the sheet')
  assert.equal(await sheet.locator('blockquote').textContent(),note)
  // No code, no link: the button becomes «try again» and the sheet says why.
  await sheet.locator('output.error').waitFor()
  assert.equal(await sheet.locator('.aiGo').getAttribute('href'),null)
  assert.equal(await sheet.locator('.aiCopy').isVisible(),false)
  await fits()
  await shot('closed')
  accepting=true
  await sheet.locator('.aiGo').focus()
  await page.keyboard.press('Enter')
  await sheet.locator('.aiGo[href]').waitFor()
  assert.deepEqual(codes.at(-1),{request:id,nick:'Козак_1',share:true},'the code knows the note and the nickname')
  assert.equal(await sheet.locator('output').textContent(),'')
  await fits()
  await shot('sheet')
  const top=s=>sheet.locator(s).evaluate(e=>e.getBoundingClientRect().top)
  assert.ok(await top('.aiWork')<await top('.aiGo'),label+': the plan it needs comes before the button')
  await sheet.locator('.aiGo').click()
  const {copied,followed}=await page.evaluate(()=>({copied,followed}))
  assert.equal(followed.length,1)
  assert.ok(followed[0].startsWith('https://chatgpt.com/?q='))
  assert.equal(new URL(followed[0]).searchParams.get('q'),copied[0],'the click copies the same text')
  assert.ok(copied[0].includes(note)&&copied[0].includes('--code '+code),'the note and the code')
  assert.match(await sheet.locator('output').textContent(),/скопіювали/)
  await page.evaluate(()=>{window.noClipboard=true})
  await sheet.locator('.aiCopy').click()
  await sheet.locator('output.error').waitFor()
  assert.equal(await page.evaluate(()=>getSelection().toString()||document.activeElement.value.slice(document.activeElement.selectionStart,document.activeElement.selectionEnd)),copied[0],'without a clipboard the prompt is selected')
  await fits()
  await shot('prompt')
  await page.evaluate(()=>{window.noClipboard=false})
  await page.keyboard.press('Escape')
  assert.equal(await open(),false)
  await page.waitForFunction(()=>!controls.paused,null,{timeout:3000})
  assert.equal(await page.evaluate(()=>document.getElementById('settings').open),false,'Escape opened no menu')
  assert.equal(await page.locator('#aiMenu').count(),0,'the pause menu has no second way in')
  // The change from above was accepted: a card says so once, and a page older than the change does not offer to show it.
  const card=page.locator('#changeLive')
  liveAt=Date.now()+600000
  await page.evaluate(()=>watchChanges())
  await card.waitFor({timeout:12000})
  assert.deepEqual(asked.at(-1),[createHash('sha256').update(code).digest('hex')],'asks with the receipt, never with the code')
  assert.match(await card.textContent(),/Дякуємо, Козак_1!.*прийнято.*Тут бракує лавки/)
  assert.equal(await card.locator('.go').isVisible(),false)
  await shot('accepted')
  if(touch)await card.locator('.x').tap()
  else await page.keyboard.press('Backspace')
  await card.waitFor({state:'hidden'})
  await page.evaluate(()=>document.getElementById('changeLive').remove())
  liveAt=1
  await page.evaluate(()=>watchChanges())
  await card.waitFor({timeout:12000})
  assert.match(await card.textContent(),/вже в грі/)
  const box=await card.boundingBox()
  assert.ok(box.x>=0&&box.x+box.width<=viewport.width,label+': the card fits')
  await shot('live')
  errors.length=0
  if(touch)await card.locator('.go').tap()
  else await page.keyboard.press('y')
  await card.waitFor({state:'hidden'})
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['zp-my-changes'])[0].seen),true,'told once')
  console.log(label,'show:',await page.evaluate(()=>JSON.stringify(jumps)),errors.splice(0).join(' ').slice(0,200))
  assert.deepEqual(errors,[])
  await page.close()
}
try{
  await check('desktop',{width:1280,height:800},false)
  await check('phone',{width:390,height:844},true)
  console.log('PASS the AI sheet: after a note, prompt, link, copy, Escape, and the card of an accepted change')
}finally{await browser.close()}
