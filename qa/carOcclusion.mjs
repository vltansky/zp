import assert from 'node:assert/strict'
import {withBrowser,watchErrors} from './harness.mjs'
import {serverFor} from './servers.mjs'

// Every car model gets baked occlusion (carBake.ts) without errors, and no
// model reads as unbaked or black. Runs its own Vite dev server unless given one:
//   node qa/carOcclusion.mjs [http://localhost:5199/zp/]
const server=await serverFor(process.argv[2],'dev')
const url=new URL('qa/showroom.html',server.game).href
try{
const models=['VAZ-2107','ВАЗ-2109','ЗАЗ-1102 Таврія','Daewoo Nexia','VAZ-2104','VAZ-2101','Skoda Octavia','ЗАЗ-968М Запорожець','ЗАЗ-965 Запорожець','Daewoo Lanos','Chevrolet Aveo']
await withBrowser(async browser=>{
  const page=await browser.newPage({viewport:{width:640,height:400}})
  page.setDefaultTimeout(300_000)
  const errors=watchErrors(page,{console:true,maxLength:400})
  await page.goto(url+'?mode=traffic&model=0&view=side')
  // Frames first, so a shader that fails to compile is reported.
  await page.waitForFunction(()=>window.showroomReady)
  await page.waitForFunction(()=>window.carOcclusion?.done)
  const stats=await page.evaluate(()=>window.carOcclusion)
  console.log(JSON.stringify(stats,null,1))
  assert.equal(stats.cars,models.length)
  const baked=(name,m)=>{
    assert.ok(m,'baked '+name)
    // Detailed interiors and underbodies pull the mean up, but the roof faces
    // the sky: occluded there means an inverted shell, zero overall a missed bake.
    assert.ok(m.occlusion>.03&&m.occlusion<.9,name+' mean occlusion '+m.occlusion)
    assert.ok(m.roof<.15,name+' roof occlusion '+m.roof)
  }
  for(const name of models)baked(name,stats.models[name])
  // The VIP bodies arrive on demand and are baked one by one, each in its own pass.
  for(const [car,name] of [['bmw','BMW M5'],['audi','Audi RS6']]){
    await page.goto(url+'?mode=vip&car='+car+'&view=side')
    const m=await (await page.waitForFunction(name=>window.carOcclusion?.models[name],name)).jsonValue()
    console.log(name,JSON.stringify(m))
    baked(name,m)
  }
  // The showroom asks for a favicon the dev server lacks.
  assert.deepEqual(errors.filter(e=>!e.includes('404')),[])
})
}finally{
  await server.stop()
}
