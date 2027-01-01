import {useTestMicrophone} from './testMicrophone.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {withBrowser,openGame} from './harness.mjs'
import {acceptTerms} from './mount.mjs'

// The built game in Chrome: I and gamepad R3 copy the 3D view, open text by default or record from a fake microphone and send
// to a stubbed relay; A sends, B cancels. Usage: node qa/changeRequestGame.mjs [screenshot folder]
const shots=process.argv[2]
if(shots)await mkdir(shots,{recursive:true})
await withBrowser(async browser=>{
  const posts=[]
  const {page,errors}=await openGame(browser,{query:'qa&requests=https://requests.example',viewport:{width:960,height:540},deviceScaleFactor:1,frames:false,
    setup:page=>page.route('https://requests.example/**',async route=>{
      posts.push(JSON.parse(route.request().postData()))
      await route.fulfill({status:201,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"ok":true,"id":'+posts.length+'}'})
    }),
    // A standard pad whose buttons the test holds and releases.
    init:[useTestMicrophone,acceptTerms,()=>{
      const held=new Set()
      window.pad={press(i){held.add(i)},release(i){held.delete(i)}}
      navigator.getGamepads=()=>[{id:'QA pad',index:0,mapping:'standard',connected:true,timestamp:performance.now(),axes:[0,0,0,0],
        buttons:Array.from({length:17},(_,i)=>({pressed:held.has(i),touched:held.has(i),value:held.has(i)?1:0}))}]
    }]})
  await page.locator('#loading').waitFor({state:'detached',timeout:150000})
  // ?qa starts in play without the title menu.
  // Software WebGL may draw well under one frame a second: waits count frames, not milliseconds.
  await page.waitForFunction(()=>window.sim?.stats.frames>3,null,{timeout:120000})
  const open=()=>page.evaluate(()=>document.getElementById('changeRequest').open)
  const recording=()=>page.locator('#changeRequest .take[data-state=recording]').waitFor({timeout:60000})
  const closed=()=>page.waitForFunction(()=>!document.getElementById('changeRequest').open,null,{timeout:60000})
  const frames=n=>page.evaluate(n=>{const f=sim.stats.frames;return new Promise(r=>{const t=setInterval(()=>{if(sim.stats.frames>=f+n){clearInterval(t);r(1)}},20)})},n)
  // The pad is polled once per frame: a press lasts two frames, then lifts for two.
  const tap=async button=>{await page.evaluate(b=>pad.press(b),button);await frames(2);await page.evaluate(b=>pad.release(b),button);await frames(2)}
  if(shots)await page.screenshot({path:shots+'/game-before-i.png'})

  // Keyboard: I copies the view and opens text; Enter sends the request.
  const drawsBefore=await page.evaluate(()=>sim.stats.frames)
  await page.keyboard.press('i')
  assert.equal(await open(),true)
  assert.equal(await page.locator('#changeRequest textarea').isVisible(),true,'text by default')
  assert.equal(await page.locator('#changeRequest .take').getAttribute('data-state'),'idle','no recording by default')
  await page.locator('#changeRequest .shot').waitFor({state:'visible'})
  await page.waitForTimeout(1300)
  await page.locator('#changeRequest textarea').fill('Тут бракує лавки')
  if(shots)await page.screenshot({path:shots+'/game-i-text.png'})
  await page.keyboard.press('Enter')
  await closed()
  assert.equal(posts.length,1)
  const [first]=posts
  assert.equal(first.text,'Тут бракує лавки')
  assert.ok(!first.audio,'the default request has no audio')
  assert.match(first.screenshot.dataUrl,/^data:image\/jpeg;base64,\/9j\//)
  const bytes=Buffer.byteLength(JSON.stringify(first))
  assert.ok(bytes<450_000,'request '+bytes)
  // The copy must be the scene, not a discarded black buffer.
  const look=await page.evaluate(async url=>{
    const img=new Image();img.src=url;await img.decode()
    const c=new OffscreenCanvas(img.width,img.height),ctx=c.getContext('2d');ctx.drawImage(img,0,0)
    const d=ctx.getImageData(0,0,img.width,img.height).data
    let sum=0,dark=0,n=0
    for(let i=0;i<d.length;i+=4*13){const l=(d[i]+d[i+1]+d[i+2])/3;sum+=l;if(l<8)dark++;n++}
    return {width:img.width,height:img.height,mean:sum/n,dark:dark/n}
  },first.screenshot.dataUrl)
  assert.ok(look.mean>25&&look.dark<.5,'a lit scene: '+JSON.stringify(look))
  if(shots)await writeFile(shots+'/captured.jpg',Buffer.from(first.screenshot.dataUrl.split(',')[1],'base64'))

  // Gamepad: R3 opens in text mode by default; after the player picks voice, it opens and records. A sends and closes.
  await tap(11)
  assert.equal(await open(),true,'R3 opens the change request')
  assert.equal(await page.locator('#changeRequest textarea').isVisible(),true)
  assert.equal(await page.locator('#changeRequest .take').getAttribute('data-state'),'idle')
  await tap(1)
  await closed()
  await page.keyboard.press('i')
  await page.locator('#changeRequest .modes [data-mode=voice]').click()
  await recording()
  await page.keyboard.press('Escape')
  await closed()
  await tap(11)
  assert.equal(await open(),true,'R3 reopens the change request')
  await recording()
  await page.waitForTimeout(1300)
  if(shots)await page.screenshot({path:shots+'/game-r3-recording.png'})
  await tap(0)
  await closed()
  assert.equal(posts.length,2,'A sent the request')
  assert.ok(posts[1].audio&&posts[1].screenshot,'R3 request carries voice and picture')
  assert.equal(await page.evaluate(()=>sim.ui.paused),false,'back in the game')
  // R3 again, B cancels without sending.
  await tap(11)
  assert.equal(await open(),true)
  await recording()
  await tap(1)
  await closed()
  await page.waitForTimeout(300)
  assert.equal(posts.length,2,'B sends nothing')
  // R3 inside the panel sends too.
  await tap(11)
  await recording()
  await page.waitForTimeout(1300)
  await tap(11)
  await closed()
  assert.equal(posts.length,3,'R3 in the panel sends')
  // A memory belongs to the pin, even over a wall, without changing the walking route.
  await page.evaluate(()=>document.getElementById('radar').click())
  await page.locator('#mapMemory').click({timeout:5000})
  const map=page.locator('#atlas')
  const original=await page.evaluate(()=>[sim.player.x,sim.player.z,sim.ui.atlas.goal])
  const box=await map.boundingBox()
  await map.click({position:{x:Math.round(box.width/2)+55,y:Math.round(box.height/2)+33}})
  const pin=await page.evaluate(()=>[sim.ui.atlas.cx,sim.ui.atlas.cz])
  assert.ok(Math.hypot(pin[0]-original[0],pin[1]-original[1])>10)
  await page.locator('#memoryVoice').click()
  await recording()
  await page.waitForTimeout(1400)
  await page.locator('#changeRequest .rec').click()
  await page.locator('#changeRequest audio').waitFor()
  assert.equal(posts.length,3)
  await page.locator('#changeRequest .send').click()
  await closed()
  assert.equal(posts.length,4)
  assert.ok(posts[3].audio&&posts[3].screenshot)
  assert.equal(posts[3].district,'Позначка на мапі')
  assert.ok(Math.hypot(posts[3].pos.x-pin[0],posts[3].pos.z-pin[1])<.01)
  assert.deepEqual(await page.evaluate(()=>[sim.player.x,sim.player.z,sim.ui.atlas.goal]),original)
  assert.ok(await page.locator('#places[open]').isVisible())
  await page.locator('#memoryBack').click()
  await page.locator('#places .close').click()
  assert.deepEqual(errors,[])
  const sizes=posts.map(p=>({audio:p.audio?.sizeBytes,shot:p.screenshot.sizeBytes,shotBase64:p.screenshot.dataUrl.length,total:Buffer.byteLength(JSON.stringify(p))}))
  console.log(JSON.stringify({look,sizes,frames:drawsBefore}))
  console.log('PASS game change request: I and R3 capture the lit view, open text by default and remember voice, Enter, A and R3 send, B cancels')
},{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']})
