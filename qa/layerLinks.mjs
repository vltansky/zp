import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import views from './layerViews.json' with {type:'json'}

const base=new URL(process.argv[2]??'http://127.0.0.1:4196')
assert.ok(['127.0.0.1','localhost'].includes(base.hostname))
await mkdir('dist/layer-links',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  for(const v of views){
    // A separate document is required because the arrival hash is read on startup.
    await page.goto(new URL('/zp/?qa='+v.id+'#'+v.id,base).href)
    await page.waitForFunction(()=>window.sim?.stats.frames>6&&!sim.district.queue.length)
    const result=await page.evaluate(ref=>{
      const {player:p,city,renderer}=sim
      return {found:city.details?.some(d=>d.id===ref),x:p.x,z:p.z,free:p.free(p.x,p.z),lost:renderer.getContext().isContextLost()}
    },v.ref)
    assert.ok(Math.hypot(result.x-v.x,result.z-v.z)<.01,v.id+' missed arrival')
    assert.ok(result.found&&result.free&&!result.lost,v.id)
    await page.screenshot({path:'dist/layer-links/'+v.id+'.png'})
    console.log(v.id,v.ref)
  }
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
