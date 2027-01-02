import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {partTime} from '../src/heldPeers.ts'
import {revision} from '../src/cityWire.ts'
import {acceptTerms,bundle,chatShell} from './mount.mjs'
import {readGameCss} from './readCss.mjs'

// Real browser channels, controls for chat, and Three actors without the city renderer.
const script=await bundle(`
  import * as T from 'three'
  import {StoneGame} from './src/skippingStone.ts'
  import {multiplayer} from './src/multiplayer.ts'
  const cam=new T.PerspectiveCamera(65,2,.1,100)
  cam.position.set(0,1,10)
  window.player={x:0,y:0,z:0,yaw:0,drive:true,model:0}
  const crowd={guests(){},follow(){},forget(){},receive(){},snapshot(){}}
  window.pebble=new StoneGame()
  const car=new T.Group(),wheel=new T.Group()
  wheel.name='WheelFrontLeft'
  car.add(wheel)
  window.ui={player,pebble,atlas:{},release(){},toast(){}}
  window.session=multiplayer(ui,crowd,new T.Scene(),cam,[car],null,[],()=>false)
  let now=0;window.tick=()=>session?.frame(.5,now+=300,true)
  window.throwStone=()=>{
    player.drive=false
    pebble.launch(player,{u:0,v:-1,speed:25,up:0})
    session.jump()
    session.frame(.1,now+300,true)
  }
  const tap=new BroadcastChannel('zp-tabs-damage2-${revision}')
  window.firstPose=new Promise(resolve=>tap.onmessage=({data})=>{
    if(!data.data.startsWith('{'))return
    const message=JSON.parse(data.data)
    if(message.type==='pose'){tap.close();resolve(message)}
  })
  tick()
`)
await withBrowser(async browser=>{
  const context=await browser.newContext({viewport:{width:840,height:420}})
  await context.clock.install()
  const errors=[]
  const tab=async path=>{
    const page=await context.newPage()
    await page.addInitScript(acceptTerms)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('websocket',()=>errors.push('unexpected relay'))
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:chatShell}))
    await page.goto('http://localhost'+path)
    await page.addStyleTag({content:await readGameCss('src/game.css')})
    await page.addScriptTag({content:script})
    return page
  }
  const a=await tab('/zp')
  assert.deepEqual(errors,[])
  assert.equal(await a.locator('.cityTag').count(),0)
  // No chat or remote actor can be invented by a control packet or invalid pose.
  await a.evaluate(async revision=>{
    const channel=new BroadcastChannel('zp-tabs-damage2-'+revision)
    for(const data of [null,'{','{"type":"welcome"}','{"type":"chat","id":1,"text":"fake"}','{"type":"pose","model":99}'])
      channel.postMessage({name:'Вкладка aaaaaaaa',data})
    channel.close()
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    tick()
  },revision)
  assert.equal(await a.locator('#cityLog div:not(.chatSystem),.cityTag').count(),0)
  assert.equal((await a.evaluate(()=>firstPose)).sent,300,'poses use the simulation frame, independent of work before sending')
  const b=await tab('/zp/')
  const capture=async()=>{if(process.argv[2])await b.screenshot({path:process.argv[2]})}
  if(!await b.locator('#connection').count())await capture()
  assert.equal(await b.locator('#connection').count(),1,'regular tabs need a local session')
  const label=p=>p.locator('#cityName').innerText()
  assert.notEqual(await label(a),await label(b))
  const joined=page=>page.waitForFunction(()=>{tick();return ui.room.names.length===2&&session.group.children.length===1},null,{timeout:3000})
  const left=async()=>{
    // The roster changes on bye. A nearby car stays visible through the reconnect window.
    await a.waitForFunction(()=>ui.room.names.length===1,null,{timeout:3000})
    await context.clock.fastForward(partTime)
    assert.equal(await a.evaluate(()=>{tick();return session.group.children.length}),0)
  }
  // The first tab has not rendered another frame since the late join.
  await joined(b)
  await joined(a)
  const move=async(from,to,x)=>{
    await from.evaluate(x=>{player.x=x;session.jump();tick()},x)
    await to.waitForFunction(x=>{tick();return session.group.children[0]?.position.x===x},x,{timeout:3000})
  }
  assert.equal(await b.evaluate(()=>session.group.parent.getObjectByName('Peer tyre contact')?.count),5)
  await move(a,b,2)
  await move(b,a,-2)
  await a.evaluate(()=>{Object.assign(player,{z:-1,steer:.25,braking:true});tick()})
  await b.waitForFunction(()=>{
    tick()
    const w=session.group.getObjectByName('WheelFrontLeft')
    const lamps=session.group.parent.getObjectByName('Traffic lamps')
    return w.rotation.x>0&&w.rotation.z<-.2&&lamps.instanceColor.array.some(v=>v>1)
  },null,{timeout:3000})
  await a.evaluate(()=>{player.braking=false;tick()})
  await b.waitForFunction(()=>{
    tick()
    const lamps=session.group.parent.getObjectByName('Traffic lamps')
    return lamps.visible&&!lamps.instanceColor.array.subarray(0,lamps.count*3).some(v=>v>1)
  },null,{timeout:3000})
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
  await left()
  assert.equal(await a.evaluate(()=>session.group.parent.getObjectByName('Peer tyre contact').visible),false)
  // Solo belongs to the tab that chose it; a new one still joins the others.
  const c=await tab('/zp/index.html')
  await joined(a)
  assert.equal(await b.locator('#speak').isVisible(),false)
  await c.close()
  await left()
  await b.locator('#connection').click()
  await joined(b)
  await b.evaluate(()=>{session.jump();tick()})
  await joined(a)
  await b.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})))
  await left()
  await b.evaluate(()=>{dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));session.jump();tick()})
  await joined(a)
  await a.evaluate(()=>throwStone())
  await b.waitForFunction(()=>pebble.nearby.size===1,null,{timeout:3000})
  await b.close()
  await left()
  for(const path of ['/zp/?qa','/zp/?reference']){
    const p=await tab(path)
    assert.equal(await p.locator('#connection').count(),0)
    await p.close()
  }
  assert.deepEqual(errors,[])
  console.log('PASS shared stone throw, distinct tabs, late join, movement, T chat, bubbles, solo, resume, exit, QA and reference')
})
