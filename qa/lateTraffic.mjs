import assert from 'node:assert/strict'
import {withBrowser,watchErrors,visitor,passLobby} from './harness.mjs'
import {serverFor} from './servers.mjs'

// A phone whose driver takes seconds to link the shaders of the city and never
// finishes those of the traffic: `node qa/lateTraffic.mjs [url]`. The page must
// open and join the shared city without waiting for cars and people. With the
// lobby it may join earlier, when the place is picked.
// Runs without ?qa, which builds traffic before the opening on every device.
const server=await serverFor(process.argv[2],'preview')
const joinMs=8000

try{
  await withBrowser(async browser=>{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,userAgent:visitor.userAgent})
    page.setDefaultTimeout(240_000)
    const errors=watchErrors(page)
    await page.addInitScript(visitor.init)
    await page.addInitScript(()=>{
      localStorage.setItem('zp-played','1')
      const COMPLETION_STATUS=0x91B1,late=window.lateTraffic={sockets:[],held:0,opened:0}
      const programs=new WeakMap()
      // Chrome without a graphics card has no parallel shader builds, and Three then asks nothing.
      const {getExtension,getSupportedExtensions}=WebGL2RenderingContext.prototype,parallel='KHR_parallel_shader_compile'
      let native=true
      WebGL2RenderingContext.prototype.getExtension=function(name){
        const found=getExtension.call(this,name)
        if(name!==parallel||found)return found
        native=false
        return {COMPLETION_STATUS_KHR:COMPLETION_STATUS}
      }
      WebGL2RenderingContext.prototype.getSupportedExtensions=function(){
        return [...new Set([...getSupportedExtensions.call(this)??[],parallel])]
      }
      const ask=WebGL2RenderingContext.prototype.getProgramParameter
      WebGL2RenderingContext.prototype.getProgramParameter=function(program,name){
        if(name!==COMPLETION_STATUS)return ask.call(this,program,name)
        if(!programs.has(program))programs.set(program,{at:performance.now(),stuck:late.opened>0})
        const link=programs.get(program)
        if(link.stuck){late.held++;return false}
        return performance.now()-link.at>9000&&(!native||ask.call(this,program,name))
      }
      new MutationObserver(()=>{
        if(!late.opened&&late.seen&&!document.querySelector('#loading'))late.opened=performance.now()
        late.seen||=!!document.querySelector('#loading')
      }).observe(document,{childList:true,subtree:true})
      // The relay itself has its own checks. Only the moment of joining matters.
      window.WebSocket=class extends EventTarget{
        static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3
        readyState=0;bufferedAmount=0
        constructor(url){super();late.sockets.push({at:performance.now(),url:String(url)})}
        send(){}
        close(){this.readyState=3}
      }
    })
    await page.route(url=>url.pathname===new URL(server.game).pathname,async route=>{
      const response=await route.fetch(),html=await response.text()
      const local=html.replace(/(<meta name="zp-relay" content=")[^"]*/,'$1ws://127.0.0.1:8787/')
      assert.notEqual(local,html,'the page names its relay')
      await route.fulfill({response,body:local})
    })
    await page.goto(server.game,{waitUntil:'domcontentloaded'})
    await passLobby(page)
    await page.waitForFunction(()=>window.lateTraffic.opened)
    await page.waitForTimeout(joinMs)
    const {opened,sockets}=await page.evaluate(()=>window.lateTraffic)
    // A slow machine may reach the first traffic shader later than the joining limit.
    const held=await page.waitForFunction(()=>window.lateTraffic.held).then(h=>h.jsonValue())
    const wait=sockets.length?Math.round(sockets[0].at-opened):undefined
    console.log('city opened at',Math.round(opened),'ms, joined',wait,'ms later, traffic shaders asked',held,'times')
    assert.ok(held>0,'the traffic is still building')
    assert.ok(wait!==undefined,`joins the shared city within ${joinMs} ms of opening`)
    assert.deepEqual(errors,[])
    await page.close()
  })
}finally{await server.stop()}
