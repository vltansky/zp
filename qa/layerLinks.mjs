import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {withBrowser,watchErrors,loadGame,patience} from './harness.mjs'
import {serverFor} from './servers.mjs'
import views from './layerViews.json' with {type:'json'}

// Without a URL argument the check starts its own vite preview of dist/.
const server=await serverFor(process.argv[2],'preview')
const base=new URL(server.url)
assert.ok(['127.0.0.1','localhost'].includes(base.hostname))
await mkdir('dist/layer-links',{recursive:true})
await withBrowser(async browser=>{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  page.setDefaultTimeout(patience)
  const errors=watchErrors(page)
  for(const v of views){
    // A separate document is required because the arrival hash is read on startup.
    await loadGame(page,{base:base.href,query:'qa='+v.id,hash:v.id,frames:false,noRaster:'runner'})
    await page.waitForFunction(()=>window.sim?.stats.frames>6&&!sim.district.queue.length)
    const result=await page.evaluate(ref=>{
      const {player:p,city,renderer}=sim
      return {found:city.details?.some(d=>d.id===ref),x:p.x,z:p.z,free:p.free(p.x,p.z),lost:renderer.getContext().isContextLost()}
    },v.ref)
    assert.ok(Math.hypot(result.x-v.x,result.z-v.z)<.01,v.id+' missed arrival '+JSON.stringify([result.x,result.z]))
    assert.ok(result.found&&result.free&&!result.lost,v.id)
    await page.screenshot({path:'dist/layer-links/'+v.id+'.png'})
    console.log(v.id,v.ref)
  }
  assert.deepEqual(errors,[])
})
