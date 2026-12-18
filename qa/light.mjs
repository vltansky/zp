import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const [out='dist/light',file='dist/Zaporizhzhia.html',mode='current']=process.argv.slice(2)
const read=async path=>JSON.parse(await readFile(path,'utf8'))
const poses=[...await read('qa/cameras.json'),...await read('qa/walkViews.json'),...await read('qa/quarterViews.json')]
const shots=[
  ['home',9.5,'Clear',1],['second',10,'Overcast',2],['corner',12,'Clear',1],
  ['from-entrance',17,'Clear',1],['slab-entry',13,'Clear',1],['april',16,'Clear',1],
  ['diagonal',11,'Clear',0],['five-porch',21,'Clear',1],['station',14,'Mist',1],
  ['second',14,'Clear',1],
  ['april',19.9,'Clear',1],['april',22,'Clear',1],
  ['second',5.15,'Clear',1],['second',22,'Rain',1]
]
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const records=[],errors=[]
try{
  const page=await browser.newPage({deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await page.goto(pathToFileURL(resolve(file)).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  for(const [id,hour,weather,quality] of shots){
    const pose=poses.find(c=>c.id===id)
    const name=id+'-'+hour
    await page.setViewportSize(id==='home'?{width:860,height:1200}:{width:1120,height:680})
    const start=await page.evaluate(({pose,hour,weather,quality})=>{
      const {sky,city,jump,stats,resize}=sim
      document.body.classList.add('clean')
      Object.assign(sky,{hour,weather,quality})
      sky.set()
      jump({...city.places[0],p:[pose.x,pose.z],target:[pose.x+Math.sin(pose.yaw),pose.z-Math.cos(pose.yaw)]},pose)
      resize()
      return stats.frames
    },{pose,hour,weather,quality})
    await page.waitForFunction(start=>sim.stats.frames>=start+5&&!sim.district.queue.length,start)
    // Finish generating reflection probes before collecting frame intervals.
    await page.waitForFunction(start=>sim.stats.frames>=start+5&&!sim.glazing?.busy,await page.evaluate(()=>sim.stats.frames))
    const row=await page.evaluate(async()=>{
      const {player,cam,renderer,district}=sim
      const stamps=[]
      for(let i=0;i<19;i++)stamps.push(await new Promise(requestAnimationFrame))
      const intervals=stamps.slice(1).map((t,i)=>t-stamps[i]).sort((a,b)=>a-b)
      const maps=new Set()
      let bytes=0,materials=0
      for(const {group} of district.pages.values())group.traverse(o=>{
        const m=o.material
        if(!m?.userData.wallShade)return
        if(!o.geometry.hasAttribute('uv1')||m.aoMap.channel!==1)throw Error('Missing UV channel')
        materials++
        if(!maps.has(m.aoMap)){
          maps.add(m.aoMap)
          bytes+=m.aoMap.image.data.byteLength
        }
      })
      return {x:player.x,z:player.z,fov:cam.fov,lost:renderer.getContext().isContextLost(),free:player.free(player.x,player.z),
        median:intervals[9],p90:intervals[16],maps:maps.size,materials,bytes,textures:renderer.info.memory.textures,
        calls:sim.stats.draws,triangles:sim.stats.triangles}
    })
    assert.ok(!row.lost&&row.free&&Math.hypot(pose.x-row.x,pose.z-row.z)<.001&&row.fov===pose.fov,name)
    if(mode==='current')assert.ok(row.maps>0&&row.bytes<=28*1024*1024,name)
    records.push({name,hour,weather,quality,...row})
    await page.screenshot({path:out+'/'+name+'.png'})
    console.log(name,row.median.toFixed(1),row.maps,row.bytes,row.textures)
  }
  if(mode==='current'){
    const disposal=await page.evaluate(()=>{
      const {district,world}=sim
      const released=new Map()
      for(const {group} of district.pages.values())group.traverse(o=>{
        const m=o.material
        if(!m?.userData.wallShade)return
        for(const r of [m,m.aoMap])if(!released.has(r)){
          released.set(r,0)
          r.addEventListener('dispose',()=>released.set(r,released.get(r)+1))
        }
      })
      const [x,z]=world.city.places.find(p=>p.id==='station').p
      district.update(x,z,0,0)
      return [...released.values()]
    })
    assert.ok(disposal.length&&disposal.every(n=>n===1),'release all page materials and atlas textures exactly once')
  }
  await writeFile(out+'/light.json',JSON.stringify({records,errors},null,2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
