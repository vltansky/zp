// Independent browser origins, first-party storage and a single-use fake backend.
// Everything, including invalid account transitions, stays in the test context.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {webkit} from 'playwright'
import {withBrowser} from './harness.mjs'
import {restorePage} from '../account/restorePage.mjs'

const {page:html,fileName,source}=await restorePage()
const js=(await build({stdin:{contents:`import {firstVisit,manualMove} from './src/siteBridge.ts'
document.querySelector('button').onclick=manualMove
firstVisit().then(leaving=>{if(!leaving)document.title='Ready'})`,resolveDir:process.cwd()},bundle:true,write:false})).outputFiles[0].text
const old='https://www.vltansky.com',home='https://mistoua.com'
async function verify(browser){
  for(const [from,to,member] of [[old,home,null],[old,home,crypto.randomUUID()]]){
    const context=await browser.newContext()
    try{
      let interrupted=true,conflict=false
      await context.addInitScript(()=>{
        if(!location.hash.startsWith('#take.'))return
        // A first return can lose the fragment. On the second one only
        // first-party durable storage survives the round trip.
        if(!localStorage.getItem('qa-interrupted')){
          localStorage.setItem('qa-interrupted','1')
          history.replaceState(null,'',location.pathname)
        }else sessionStorage.removeItem('zp-bridge-return')
      })
      const who=new Map([[from,member]]),tickets=new Map()
      await context.addInitScript(()=>Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false}))
      await context.route('**/*',async route=>{
        const request=route.request(),{origin,pathname}=new URL(request.url())
        if(pathname==='/zp/restore.html')return route.fulfill({contentType:'text/html',body:html})
        if(pathname==='/zp/'+fileName)return route.fulfill({contentType:'text/javascript',body:source})
        if(pathname==='/seed')return route.fulfill({contentType:'text/html',body:'<title>Seed</title>'})
        if(pathname==='/api/zp/account/identity'&&origin===from&&interrupted){
          interrupted=false
          return route.fulfill({status:503})
        }
        if(pathname==='/api/zp/account/identity')return route.fulfill({json:{member:who.get(origin)??null}})
        if(pathname==='/api/zp/account/handoff'){
          const body=request.postDataJSON()
          if(body.op==='offer'){
            const ticket=crypto.randomUUID()
            // A discarded ticket expires without a claim on the real service.
            for(const [prior,request] of tickets)if(request.challenge===body.challenge)tickets.delete(prior)
            tickets.set(ticket,body)
            return route.fulfill({json:{ticket}})
          }
          const packet=tickets.get(body.ticket)
          assert.ok(packet)
          tickets.delete(body.ticket)
          if(conflict)return route.fulfill({status:409})
          who.set(origin,packet.member)
          return route.fulfill({json:packet})
        }
        if(pathname==='/'||pathname==='/zp/')return route.fulfill({contentType:'text/html',body:'<button>Restore</button><script>'+js+'</script>'})
        return route.abort()
      })
      const tab=await context.newPage()
      tab.setDefaultTimeout(16000)
      const key=member?'zp-member:'+member+':zp-taxi-best':'zp-taxi-best'
      await tab.goto(from+'/seed')
      await tab.evaluate(key=>localStorage.setItem(key,'77'),key)
      const url=to+(to===home?'/':'/zp/')+'?city=3#festival/76'
      await tab.goto(member?url:from+'/zp/?city=3#festival/76',{waitUntil:'commit'})
      await tab.waitForFunction(()=>document.title==='Ready')
      assert.equal(tab.url(),url)
      assert.equal(await tab.evaluate(key=>localStorage.getItem(key),key),'77')
      assert.equal(await tab.evaluate(()=>sessionStorage.getItem('zp-wix-player')),member)
      await tab.goto(from+'/seed')
      assert.equal(await tab.evaluate(key=>localStorage.getItem(key),key),'77')
      console.log('Verified interrupted transfer and original save',member?'member':'guest')
      if(!member){
        await tab.goto(home+'/seed')
        await tab.evaluate(()=>{
          localStorage.setItem('zp-taxi-best','88')
          localStorage.setItem('zp-bridge-attempt','done')
        })
        conflict=true
        await tab.goto(from+'/zp/',{waitUntil:'commit'})
        await tab.getByText('Відкрити оригінал').waitFor()
        assert.equal(await tab.evaluate(()=>localStorage.getItem('zp-taxi-best')),'88')
        await tab.getByText('Відкрити оригінал').click()
        await tab.waitForFunction(()=>document.title==='Ready')
        assert.equal(tab.url(),from+'/zp/?legacy=1')
        assert.equal(await tab.evaluate(()=>localStorage.getItem('zp-taxi-best')),'77')
        conflict=false
        await tab.goto(from+'/zp/',{waitUntil:'commit'})
        await tab.waitForFunction(()=>document.title==='Ready')
        assert.equal(tab.url(),home+'/')
        assert.equal(await tab.evaluate(()=>localStorage.getItem('zp-taxi-best')),'88')
      }
      if(process.env.ZP_WEBKIT)continue
      await tab.goto(from+'/seed')
      await tab.evaluate(async()=>new Promise((ok,fail)=>{
        const request=indexedDB.open('zp-photographs',2)
        request.onupgradeneeded=()=>request.result.createObjectStore('photos',{keyPath:'id'}).createIndex('date','date')
        request.onerror=fail
        request.onsuccess=()=>{
          const tx=request.result.transaction('photos','readwrite')
          tx.objectStore('photos').add({id:'test',date:1,blob:new Blob(['photo'])})
          tx.onabort=()=>fail(tx.error)
          tx.oncomplete=()=>{request.result.close();ok()}
        }
      }))
      await tab.goto(url)
      await tab.waitForFunction(()=>document.title==='Ready')
      await tab.locator('button').click()
      await tab.getByText('Скопіювати фото з іншого сайту').click()
      await tab.getByText('Фото скопійовано.').waitFor()
      assert.equal(await tab.evaluate(async()=>new Promise(resolve=>{
        const r=indexedDB.open('zp-photographs',2)
        r.onsuccess=()=>{
          const q=r.result.transaction('photos').objectStore('photos').get('test')
          q.onsuccess=()=>resolve(q.result.blob.text())
        }
      })),'photo')
      assert.equal(tickets.size,0)
      console.log(from,'to',to,'progress, session scope, deep link and original photograph preserved')
    }finally{await context.close()}
  }
}
if(process.env.ZP_WEBKIT){
  const browser=await webkit.launch()
  try{await verify(browser)}finally{await browser.close()}
}else await withBrowser(verify)
