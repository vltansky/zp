// Explicit integration probe: two Chrome processes, two encrypted Wix rows. No live chat participants.
import assert from 'node:assert/strict'
import {launch} from './harness.mjs'
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'

if(!process.argv.includes('--wix'))throw Error('Pass --wix to exercise the live signaling collection')
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {menuReady,connectMenu} from './src/menu.ts'
  import {multiplayer} from './src/multiplayer.ts'
  const cam=new T.PerspectiveCamera(65,2,.1,100)
  cam.position.set(0,1,10)
  window.player={x:0,y:0,z:0,yaw:0,drive:true,model:0}
  connectMenu(()=>{},()=>{},()=>{})
  window.session=multiplayer({player,release(){},toast(){}},{follow(){},guests(){},forget(){}},new T.Scene(),cam,[new T.Group()],null,[],()=>false)
  let now=0;window.tick=()=>session?.frame(.5,now+=300,true)
  menuReady()
`},bundle:true,write:false,loader:{'.mp3':'dataurl'}})
const browsers=[],errors=[],requests=[]
try{
  async function client(url){
    const browser=await launch()
    browsers.push(browser)
    const page=await browser.newPage()
    page.on('pageerror',e=>errors.push(e.name))
    page.on('response',res=>{
      if(new URL(res.url()).hostname==='www.wixapis.com')requests.push([res.request().method(),res.status()])
    })
    await page.route('https://www.vltansky.com/**',r=>r.fulfill({contentType:'text/html',body:'<div id="loading"></div><div id="ui"></div>'}))
    await page.route('https://us.i.posthog.com/**',r=>r.abort())
    await page.goto(url)
    await page.addStyleTag({content:await readFile('src/game.css','utf8')})
    await page.addScriptTag({content:bundle.outputFiles[0].text})
    return page
  }
  const a=await client('https://www.vltansky.com/zp/')
  await a.click('#inviteCity')
  await a.click('#friendAction')
  await a.waitForSelector('#friendCity input:visible',{timeout:16000})
  const b=await client(await a.inputValue('#friendCity input'))
  assert.equal(new URL(b.url()).hash,'')
  await b.click('#friendAction')
  for(const page of [a,b])await page.waitForFunction(()=>document.querySelector('#cityStatus')?.textContent.includes('Вдвох'),null,{timeout:30000})
  const count=requests.length
  for(const [from,to,x] of [[a,b,2],[b,a,-2]]){
    await from.evaluate(x=>{player.x=x;session.jump();tick()},x)
    await to.waitForFunction(x=>{tick();return session.group.children[0]?.position.x===x},x,{timeout:5000})
  }
  for(const [from,to,text] of [[a,b,'Привіт!'],[b,a,'Вітаю!']]){
    await from.keyboard.press('t')
    await from.keyboard.insertText(text)
    await from.keyboard.press('Enter')
    await to.waitForFunction(text=>document.querySelector('#cityLog').textContent.includes(text),text,{timeout:3000})
  }
  assert.equal(requests.length,count)
  await b.click('#connection')
  await a.waitForFunction(()=>session.group.children.length===0,null,{timeout:6000})
  assert.deepEqual(errors,[])
  console.log('PASS isolated Chrome, invite, motion, chat, exit and no Wix traffic after connection')
}finally{
  console.log('Wix HTTP codes',requests)
  await Promise.all(browsers.map(b=>b.close()))
}
