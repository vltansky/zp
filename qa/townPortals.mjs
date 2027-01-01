// Steps through a town portal both ways: a visitor arrives beside the ring that
// leads home, and one key opens the other town with our address in the link.
//   node qa/townPortals.mjs
// No other site is contacted: the trip out is answered here.
import assert from 'node:assert/strict'
import {withBrowser,openGame} from './harness.mjs'

// Only what the page decides is checked, so skip the full-size drawing.
const light=()=>{
  const P=WebGL2RenderingContext.prototype,viewport=P.viewport
  let big=false
  P.viewport=function(x,y,w,h){big=w*h>200000;viewport.call(this,x,y,w,h)}
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const draw=P[name]
    P[name]=function(...a){if(!big)draw.apply(this,a)}
  }
}
const state=()=>({x:sim.player.x,z:sim.player.z,yaw:sim.player.yaw,drive:sim.player.drive,offer:sim.ui.talk.offer,
  button:document.getElementById('ride').textContent,injected:!!document.querySelector('#ride b,#ride img')})
const ready=page=>page.waitForFunction(()=>sim.ui.talk.offer&&!document.getElementById('ride').hidden,undefined,{timeout:60_000})

await withBrowser(async browser=>{
  const trips=[
    {from:'https://gamebro-ua.itch.io/brovary3d',says:/Бровари \(gamebro-ua\.itch\.io\)/},
    {from:'https://ivanbashkirov.com/odessa/',says:/Одеса \(ivanbashkirov\.com\)/},
    {from:'https://lviver.com/play',says:/Львів \(lviver\.com\)/},
    {from:'https://town.invalid/play/?a=<b>x</b>',says:/town\.invalid/}]
  for(const {from,says} of trips){
    const asked=[]
    const {page,errors}=await openGame(browser,{query:'qa&traffic=off&portal=1&name=%3Cb%3EX&from='+encodeURIComponent(from),
      viewport:{width:640,height:400},init:light,timeout:180_000,setup:p=>p.route(/^https:/,route=>{
        if(!route.request().isNavigationRequest())return route.abort()
        asked.push(route.request().url())
        return route.fulfill({contentType:'text/html',body:'<title>there</title>'})
      })})
    await ready(page)
    const here=await page.evaluate(state)
    assert.equal(here.drive,false,'a visitor walks')
    assert.match(here.offer,says)
    assert.match(here.button,says)
    assert.equal(here.injected,false,'the link is text')
    assert.deepEqual(asked,[],'nothing opens on its own')
    await page.keyboard.press('KeyE')
    await page.waitForFunction(()=>document.title==='there',undefined,{timeout:60_000})
    const url=new URL(asked[0]),home=new URL(from)
    assert.equal(url.host,home.host)
    assert.equal(url.searchParams.get('portal'),'1')
    assert.equal(url.searchParams.get('from'),'https://www.vltansky.com/zp/')
    assert.equal(url.searchParams.get('name'),'Zaporizhzhia')
    assert.equal(url.searchParams.get('utm_source'),'zp')
    assert.deepEqual(errors,[])
    await page.close()
    console.log('✓ '+home.host)
  }
})
