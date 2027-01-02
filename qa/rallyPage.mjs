// What the checks of city events share: a real client on the local relay and its event card.
import {join} from 'node:path'
import {relayInit} from './servers.mjs'

const output=process.env.TMPDIR||'/tmp'
export const shot=(page,name)=>page.screenshot({path:join(output,`zp-rally-${name}.png`),timeout:120000})
export async function player(browser,servers,errors,options){
  const context=await browser.newContext(options),page=await context.newPage()
  page.setDefaultTimeout(400000)
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  // A reload mid-check loses `sim` and looks like a broken event, so name it and what Vite said before it.
  // Vite reloads once after it prepares its packages for the first time. That one comes before the game.
  let ready=false
  page.on('console',m=>{if(m.text().startsWith('[vite]'))console.error(m.text())})
  page.on('domcontentloaded',()=>{if(ready)errors.push('the page reloaded by itself')})
  page.on('crash',()=>console.error('the page crashed'))
  const {script,arg}=relayInit(servers.relay.port)
  await page.addInitScript(script,arg)
  await page.addInitScript(()=>localStorage.setItem('zp-lang','uk'))
  await page.goto(new URL('/zp/?qa&multiplayer=local&traffic=off',servers.dev.url).href,{waitUntil:'commit'})
  await page.waitForFunction(()=>window.sim?.stats.frames>2&&document.querySelector('#cityStatus').innerText.includes('Гість'))
  ready=true
  return page
}
export const card=page=>page.locator('#rally')
export const says=(page,words)=>page.waitForFunction(words=>{
  const box=document.querySelector('#rally')
  return box&&!box.hidden&&box.innerText.includes(words)
},words,{timeout:150_000}).catch(async error=>{
  // A slow machine can use up the two minutes of joining, so say which phase it was.
  const seen=await page.evaluate(()=>[document.querySelector('#rally').innerText,sim.rally.now(),JSON.stringify(sim.rally.state)])
  throw Error('the card never says «'+words+'»: '+seen.join(' | '),{cause:error})
})
// Everything the card shares the top of the screen with. On a small phone the joystick's invisible
// touch zone reaches the card, so the joystick is measured by its visible base and the button by who gets the tap.
export const overlap=page=>page.evaluate(()=>{
  const r=document.querySelector('#rally').getBoundingClientRect()
  return ['#bar','#cityChat .cityBar','#cityLog','.phoneChatRow','#voiceBar','#voiceArea','#place','#phoneFeed>div','#goal','#found','#fairHint','#event','#eventTimer','#voiceMic','#matchdayHud','#menuBtn','#radar','#pad','#base'].filter(s=>{
    const node=document.querySelector(s),e=node?.getBoundingClientRect()
    if(node&&getComputedStyle(node).opacity==='0')return false
    return e&&e.width&&e.height&&e.left<r.right&&r.left<e.right&&e.top<r.bottom&&r.top<e.bottom
  })
})
