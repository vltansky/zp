import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

// Independent period OSM nodes, in projected city metres. A missing scene
// instance must not remove a case from the map or collision checks.
const sites=[[1351251736,-266.03,-905.46],[1782518473,4896.08,2630.13],[4244201256,-201.17,1315.26]]
const [game='dist/Zaporizhzhia.html',dir='dist/road-blocks']=process.argv.slice(2)
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  page.setDefaultTimeout(120000)
  const errors=[],results=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.goto(pathToFileURL(resolve(game)).href+'?qa&reference#home')
  await page.waitForFunction(()=>window.sim?.stats.frames>3)
  for(const [id,x,z] of sites){
    for(const side of [1,-1]){
      const frame=await page.evaluate(({x,z,side})=>{
        const {world,sky,city,jump,stats}=sim
        const {edge:e}=world.street(x,z,false,true)
        const yaw=Math.atan2(e.b[0]-e.a[0],e.a[1]-e.b[1])+(side===1?0:Math.PI)
        sky.quality=1;sky.hour=14;sky.weather='Clear';sky.set()
        jump({...city.places[0],id:'block',p:[x-Math.sin(yaw)*13,z+Math.cos(yaw)*13],target:[x,z]},{yaw,pitch:-.085,fov:44})
        return stats.frames
      },{x,z,side})
      await page.waitForFunction(f=>sim.stats.frames>f+6&&!sim.district.queue.length,frame)
      const approach=await page.evaluate(({x,z})=>{
        const {player:p,district,world}=sim
        const {edge,d}=world.street(x,z,false,true)
        return {free:p.free(p.x,p.z),solid:district.obstacle(x,z,.3),car:p.free(x,z,true),
          road:edge.r.id,distance:d}
      },{x,z})
      await page.screenshot({path:dir+'/'+id+'-'+side+'.png'})
      results.push({id,side,...approach})
    }
    await page.keyboard.press('m')
    await page.locator('#atlas').waitFor({state:'visible'})
    const markers=await page.evaluate(({x,z})=>{
      const a=sim.ui.atlas,p=sim.player
      const check=(mini,zoom,satellite)=>{
        Object.assign(a,{cx:x,cz:z,zoom,satellite})
        // Turn away for the pixel check to keep the translucent heading
        // cone out of the sample. The matched street shots use the real yaw.
        const saved=p.yaw
        if(mini)p.yaw+=Math.PI
        a.render(mini)
        p.yaw=saved
        const c=mini?a.mini:a.map
        const k=mini?c.width/228:zoom
        const u=c.width/2+(mini?x-p.x:0)*k,v=c.height/2+(mini?z-p.z:0)*k
        const pixels=c.getContext('2d').getImageData(Math.round(u)-7,Math.round(v)-7,14,14).data
        for(let i=0;i<pixels.length;i+=4)if(pixels[i]===255&&pixels[i+1]===118&&pixels[i+2]===76)return true
        return false
      }
      return [check(false,.08,false),check(false,4,true),check(false,4,false),check(true,4,false)]
    },{x,z})
    await page.screenshot({path:dir+'/'+id+'-map.png'})
    await page.keyboard.press('Escape')
    results.at(-1).markers=markers
  }
  console.log(JSON.stringify(results))
  assert.deepEqual(errors,[])
  for(const r of results){
    assert.ok(r.free&&r.solid&&!r.car&&r.distance<1,String(r.id))
    if(r.markers)assert.deepEqual(r.markers,[false,true,true,true],String(r.id))
  }
}finally{await browser.close()}
