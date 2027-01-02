// A fresh start must outlast a host that refuses its files for a while.
// Cloudflare in front of the site answers 429 with `cf-mitigated: challenge` to an address
// it takes for a robot, for up to 24 seconds in the traces of 1 and 2 January 2027. One file
// asked for only once is enough to end the start, so this refuses every picture, pack and
// decoder at the same time and does not name them.
import assert from 'node:assert/strict'
import {withBrowser,openGame,patience} from './harness.mjs'
import {previewServer} from './servers.mjs'

const refuseMs=10_000
const server=await previewServer()
try{
  await withBrowser(async browser=>{
    const refused=new Set()
    let from=0
    const {page}=await openGame(browser,{base:server.game,query:'qa',hash:'festival',frames:false,waitUntil:'commit',
      viewport:{width:480,height:270},serviceWorkers:'block',
      setup:page=>page.route(/\/zp\/assets\/.*\.(webp|jpg|png|hdr|bin|wasm)$/,route=>{
        from||=Date.now()
        if(Date.now()-from>refuseMs)return route.continue()
        refused.add(new URL(route.request().url()).pathname.split('/').pop())
        return route.fulfill({status:429,contentType:'text/html',headers:{'cf-mitigated':'challenge'},body:'<html>'})
      })})
    const outcome=await page.waitForFunction(()=>window.sim?.stats.frames>1?'city':
      /Не вдалося завантажити/.test(document.getElementById('loading')?.textContent??'')?'error':'',null,{timeout:patience})
    const kinds=[...refused].map(name=>name.split('.').pop())
    console.log(JSON.stringify({outcome:await outcome.jsonValue(),refused:refused.size,seconds:Math.round((Date.now()-from)/1000)}))
    for(const kind of ['webp','bin','wasm'])assert.ok(kinds.includes(kind),'the start no longer asks for a .'+kind+' while files are refused')
    assert.equal(await outcome.jsonValue(),'city')
  })
}finally{await server.stop()}
