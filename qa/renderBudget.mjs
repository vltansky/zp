import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'

const game=new URL('../dist/Zaporizhzhia.html',import.meta.url)
const hash=async()=>createHash('sha256').update(await readFile(game)).digest('hex')
const sha=await hash()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
async function measure(fallback){
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  page.on('pageerror',error=>{console.error(error.message);errors.push(error.message)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  // Exercise the actual capability fallbacks without shipping a debug switch.
  if(fallback)await page.addInitScript(()=>{
    window.Worker=undefined
    const proto=WebGL2RenderingContext.prototype,get=proto.getExtension
    proto.getExtension=function(name){
      return name==='WEBGL_multi_draw'?null:get.call(this,name)
    }
  })
  await page.goto(game.href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>2)
  const results=[]
  for(const [id,quality] of [['home',1],['damba',2],['home',1]]){
    const row=await page.evaluate(async({id,quality})=>{
      const {district,sky,stats,player,renderer}=sim
      const frame=()=>new Promise(requestAnimationFrame)
      const load=district.load,slices=[]
      district.load=function(budget,...rest){
        const n=this.queue.length,start=performance.now()
        load.call(this,budget,...rest)
        if(n&&budget===5)slices.push(performance.now()-start)
      }
      sky.quality=quality;sky.set();sim.resize()
      sim.jump(sim.city.places.find(p=>p.id===id))
      const start=performance.now()
      do{
        await frame()
        if(performance.now()-start>60000)throw Error('District did not settle')
      }while(district.queue.length)
      const settleMs=Math.round(performance.now()-start)
      // Include deferred batching, all six cube faces and the final crossfade.
      for(let i=0;i<18;i++)await frame()
      district.load=load
      // Compare source pages before culling. Identical triangle totals alone
      // cannot catch a lost wall attribute or a collider on the wrong tile.
      let fingerprint=17
      const mix=n=>{fingerprint=Math.imul(fingerprint,31)+n|0}
      for(const [key,page] of [...district.pages].sort(([a],[b])=>a-b)){
        mix(key);mix(page.lod);mix(page.architecture)
        for(const block of page.blocks)for(const n of block)mix(Math.round(n*1000))
        mix(page.porches.length);mix(page.lamps.length)
        page.group.children[1].traverse(mesh=>{
          if(!mesh.isMesh)return
          mix(mesh.castShadow?1:0)
          mix(mesh.material.aoMap?.image.width??0)
          mix(mesh.geometry.index.count)
          for(const [key,attr] of Object.entries(mesh.geometry.attributes)){
            for(const c of key)mix(c.charCodeAt(0))
            mix(attr.count);mix(attr.itemSize)
            for(let i=0;i<attr.array.length;i+=37)mix(Math.round(attr.array[i]*1000))
          }
        })
      }
      return {fingerprint,id,quality,draws:stats.draws,triangles:stats.triangles,pages:district.pages.size,
        free:player.free(player.x,player.z),multi:renderer.extensions.has('WEBGL_multi_draw'),
        ...district.workerStats,settleMs,peakMs:Math.max(0,...slices),totalMs:slices.reduce((a,b)=>a+b,0)}
    },{id,quality})
    assert.ok(row.free&&!row.failed)
    results.push(row)
  }
  await page.close()
  return results
}
try{
  const fallback=await measure(true),normal=await measure(false)
  console.log(sha)
  console.table([...fallback,...normal])
  assert.equal(await hash(),sha)
  assert.deepEqual(errors,[])
  assert.equal(fallback.at(-1).used,0)
  assert.ok(normal.at(-1).used>0)
  for(const [i,row] of normal.entries()){
    assert.equal(row.pages,fallback[i].pages)
    assert.equal(row.fingerprint,fallback[i].fingerprint)
    if(row.multi)assert.ok(row.draws<fallback[i].draws)
  }
}finally{await browser.close()}
