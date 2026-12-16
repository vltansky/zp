import {chromium} from 'playwright'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const [dir='dist/porches',file='dist/Zaporizhzhia.html']=process.argv.slice(2)
const read=async name=>JSON.parse(await readFile('qa/'+name+'.json','utf8'))
const views=[...await read('quarterViews'),...await read('housingViews'),...await read('walkViews')]
const samples=[],poses=[],errors=[]
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  await mkdir(dir,{recursive:true})
  const page=await browser.newPage({viewport:{width:1120,height:680},deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  await page.goto(pathToFileURL(resolve(file)).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  async function arrive(pose,hour,quality=1,weather='Clear'){
    const frame=await page.evaluate(({pose:p,hour,quality,weather})=>{
      const {sky,jump,stats,city,resize}=sim
      document.body.classList.add('clean')
      Object.assign(sky,{hour,quality,weather})
      sky.set()
      jump({...city.places[0],p:[p.x,p.z],target:[p.x+Math.sin(p.yaw),p.z-Math.cos(p.yaw)]},p)
      resize()
      return stats.frames
    },{pose,hour,quality,weather})
    await page.waitForFunction(n=>sim.stats.frames>n+12&&!sim.district.queue.length&&!sim.glazing.busy,frame)
  }
  for(const [id,kind] of [['second','globe'],['slab-entry','round'],['near44','hood'],['near3','hood'],['second','box']]){
    await arrive(views.find(p=>p.id===id),14)
    const light=await page.evaluate(kind=>{
      const {cam,district}=sim
      const range=p=>Math.hypot(p.x-cam.position.x,p.z-cam.position.z)
      return district.porches.filter(p=>p.kind===kind).sort((a,b)=>range(a)-range(b))[0]
    },kind)
    assert.ok(light,id)
    console.log(id,light.kind,light.x.toFixed(2),light.z.toFixed(2))
    const {x,z,nx,nz}=light
    const shift=kind==='hood'?1.165:kind==='round'?1.286:0
    for(const [hour,offset,q,weather] of [[14,0,1,'Clear'],[21.5,0,1,'Clear'],[21.5,1.34,2,'Rain'],[22,-1.12,0,'Clear']]){
      const tx=x+shift*nz,tz=z-shift*nx
      // Pick the closest legal camera on the approach, never inside a tree
      // or hand-placed railing. The authored lamp remains the fixed target.
      const [px,pz]=await page.evaluate(({tx,tz,nx,nz,offset})=>{
        for(const d of [3.93,4.19,4.59,3.66,5.25])for(const scale of [1,.85,.62,.38]){
          const u=tx+nx*d+offset*scale*nz,v=tz+nz*d-offset*scale*nx
          if(sim.player.free(u,v,false))return [u,v]
        }
        throw Error('unreachable doorway')
      },{tx,tz,nx,nz,offset})
      const pose={id:(kind==='box'?'adjacent':id)+'-'+hour+'-'+q,x:px,z:pz,yaw:Math.atan2(tx-px,pz-tz),pitch:-.039,fov:49,hour}
      await arrive(pose,hour,q,weather)
      const row=await page.evaluate(lamp=>{
        const {cam,player,district,renderer,sky,stats}=sim
        const shadowTargets=[...district.pages.values()].flatMap(p=>p.porches)
        if(district.porches.length!==shadowTargets.length||!district.porches.every(s=>shadowTargets.includes(s)))
          throw Error('orphaned light')
        const pos=cam.position.clone().set(lamp.x,lamp.y,lamp.z).project(cam)
        const statsAtEye={x:player.x,z:player.z,free:player.free(player.x,player.z),lamps:sky.lights.length,
          draws:stats.draws,lost:renderer.getContext().isContextLost(),cx:(1+pos.x)*560,cy:(1-pos.y)*340}
        return {...statsAtEye,found:shadowTargets.some(s=>s.x===lamp.x&&s.z===lamp.z&&s.y===lamp.y)}
      },light)
      assert.ok(row.free&&!row.lost&&Math.hypot(row.x-px,row.z-pz)<.001,pose.id+' blocked')
      assert.equal(row.lamps,4)
      assert.ok(row.found,pose.id+' missing lamp in the near facade')
      const capture=await page.screenshot({path:dir+'/'+pose.id+'.png'})
      // Read the actual shaded pixels, including tone mapping and postprocessing.
      row.luma=await page.evaluate(async({src,x,y})=>{
        const im=new Image()
        im.src='data:image/png;base64,'+src
        await im.decode()
        const ctx=document.createElement('canvas').getContext('2d')
        ctx.drawImage(im,Math.round(x)-4,Math.round(y)-4,8,8,0,0,8,8)
        const bytes=ctx.getImageData(0,0,8,8).data
        let total=0
        for(let k=0;k<bytes.length;k+=4)total+=.299*bytes[k]+.587*bytes[k+1]+.114*bytes[k+2]
        return total/64
      },{src:capture.toString('base64'),x:row.cx,y:row.cy})
      if(hour>20)assert.ok(row.luma>185&&row.luma<250,pose.id+' unlit or clipped '+row.luma)
      if(q===1)poses.push(pose)
      samples.push({pose,light,weather,q,...row})
    }
  }
  assert.deepEqual(errors,[])
  await writeFile(dir+'/report.json',JSON.stringify(samples,null,2))
  await writeFile(dir+'/close.json',JSON.stringify(poses,null,2))
}finally{await browser.close()}
