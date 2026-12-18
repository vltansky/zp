import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {revision} from '../src/cityWire.ts'
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'

// Real browser channels, controls for chat, and Three actors without the city renderer.
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {multiplayer} from './src/multiplayer.ts'
  const cam=new T.PerspectiveCamera(65,2,.1,100)
  cam.position.set(0,1,10)
  window.player={x:0,y:0,z:0,yaw:0,drive:true,model:0}
  window.session=multiplayer({player,release(){},toast(){}},new T.Scene(),cam,[new T.Group()],null,[],()=>false)
  let now=0;window.tick=()=>session?.frame(.5,now+=300,true)
  tick()
`},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome'})
try{
  const context=await browser.newContext({viewport:{width:840,height:420}})
  const errors=[]
  const tab=async path=>{
    const page=await context.newPage()
    page.on('pageerror',e=>errors.push(e.message))
    page.on('websocket',()=>errors.push('unexpected relay'))
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<div id="ui"></div>'}))
    await page.goto('http://localhost'+path)
    await page.addStyleTag({content:await readFile('src/game.css','utf8')})
    await page.addScriptTag({content:bundle.outputFiles[0].text})
    return page
  }
  const a=await tab('/zp')
  assert.deepEqual(errors,[])
  assert.equal(await a.locator('.cityTag').count(),0)
  // No chat or remote actor can be invented by a control packet or invalid pose.
  await a.evaluate(async revision=>{
    const channel=new BroadcastChannel('zp-tabs-'+revision)
    for(const data of [null,'{','{"type":"welcome"}','{"type":"chat","id":1,"text":"fake"}','{"type":"pose","model":99}'])
      channel.postMessage({name:'Вкладка aaaaaaaa',data})
    channel.close()
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    tick()
  },revision)
  assert.equal(await a.locator('#cityLog div,.cityTag').count(),0)
  const b=await tab('/zp/')
  const capture=async()=>{if(process.argv[2])await b.screenshot({path:process.argv[2]})}
  if(!await b.locator('#connection').count())await capture()
  assert.equal(await b.locator('#connection').count(),1,'regular tabs need a local session')
  const label=p=>p.locator('#connection').innerText()
  assert.notEqual(await label(a),await label(b))
  const count=(page,n)=>page.waitForFunction(n=>{tick();return session.group.children.length===n},n,{timeout:3000})
  // The first tab has not rendered another frame since the late join.
  await count(b,1)
  await count(a,1)
  const move=async(from,to,x)=>{
    await from.evaluate(x=>{player.x=x;session.jump();tick()},x)
    await to.waitForFunction(x=>{tick();return session.group.children[0]?.position.x===x},x,{timeout:3000})
  }
  await move(a,b,2)
  await move(b,a,-2)
  const say=async(from,to,text)=>{
    await from.bringToFront()
    await from.keyboard.press('t')
    await from.keyboard.insertText(text)
    await from.keyboard.press('Enter')
    await to.bringToFront()
    await to.waitForFunction(text=>{tick();return [...document.querySelectorAll('.cityTag span')].some(n=>n.innerText===text)},text,{timeout:3000})
    assert.equal(await to.locator('#cityLog').getByText(text,{exact:false}).count(),1)
  }
  await say(a,b,'Привіт!')
  await capture()
  await say(b,a,'Вітаю!')
  await b.locator('#connection').click()
  await count(a,0)
  const c=await tab('/zp/index.html')
  assert.equal(await c.locator('#speak').isVisible(),false)
  await c.close()
  await b.locator('#connection').click()
  await count(b,1)
  await b.evaluate(()=>{session.jump();tick()})
  await count(a,1)
  await b.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})))
  await count(a,0)
  await b.evaluate(()=>{dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));session.jump();tick()})
  await count(a,1)
  await b.close()
  await count(a,0)
  for(const path of ['/zp/?qa','/zp/?reference']){
    const p=await tab(path)
    assert.equal(await p.locator('#connection').count(),0)
    await p.close()
  }
  assert.deepEqual(errors,[])
  console.log('PASS distinct tabs, late join, movement, T chat, bubbles, solo, resume, exit, QA and reference')
}finally{await browser.close()}
