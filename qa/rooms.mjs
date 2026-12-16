import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const out=process.argv[2]??'dist/rooms'
const poses=JSON.parse(await readFile('qa/quarterViews.json','utf8'))
const origin=poses.find(p=>p.id==='second')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[],rows=[]
try{
  await mkdir(out,{recursive:true})
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await page.goto(pathToFileURL(resolve('dist/Zaporizhzhia.html')).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  async function view(pose){
    const start=await page.evaluate(p=>{
      const {sky,jump,stats,city}=sim
      document.body.classList.add('clean')
      Object.assign(sky,{hour:22,weather:'Clear',quality:1})
      sky.set()
      jump({...city.places[0],p:[p.x,p.z],target:[p.x+Math.sin(p.yaw),p.z-Math.cos(p.yaw)]},p)
      return stats.frames
    },pose)
    await page.waitForFunction(n=>sim.stats.frames>=n+12&&!sim.district.queue.length&&!sim.glazing.busy,start)
  }
  await view(origin)
  // Select a real lit opening from the mesh, so the checks follow facade edits.
  const result=await page.evaluate(()=>{
    const {cam,district}=sim
    const picks=[]
    let plain=0,rooms=0,gallery=0
    for(const {group} of district.pages.values())group.traverse(o=>{
      const a=o.geometry?.attributes
      if(!a?.aperture)return
      const {aperture:code,position:pos,uv}=a
      if(code.count!==pos.count||pos.count%4)throw Error('unaligned quads')
      for(let i=0;i<pos.count;i+=4){
        for(let j=i+1;j<i+4;j++)for(let k=0;k<3;k++)
          if(code.array[3*i+k]!==code.array[3*j+k])throw Error('interpolated seed')
        // TV5 gallery door at the inner corner uses a lit window texture.
        // Its hand-built dark recess must not acquire an apartment.
        const w=Math.hypot(pos.getX(i+1)-pos.getX(i),pos.getZ(i+1)-pos.getZ(i))
        if(Math.abs(w-.818)<.001&&Math.abs(pos.getY(i+2)-pos.getY(i)-2.486)<.001){
          gallery++
          if(code.getX(i))throw Error('room drawn over gallery door')
        }
        if(!code.getX(i)){plain++;continue}
        rooms++
        if(uv.getY(i)<.25||uv.getX(i)>1)throw Error('door, plate or shop marked as a room')
        const idx=(3-Math.floor(4*uv.getY(i)))*4+Math.floor(4*uv.getX(i))
        if(![2,4,6,9,11].includes(idx))continue
        const point=j=>cam.position.clone().fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld)
        const base=point(i),across=point(i+1).sub(base),up=point(i+3).sub(base)
        const center=point(i+2).lerp(base,.5),delta=center.clone().sub(cam.position)
        if(delta.length()>12||Math.abs(delta.y)>2.5||delta.dot(cam.getWorldDirection(cam.position.clone()))<2)continue
        picks.push({base:base.toArray(),across:across.toArray(),up:up.toArray(),distance:delta.length(),
          x:center.x,z:center.z,tx:across.clone().normalize().x,tz:across.clone().normalize().z,dy:delta.y})
      }
    })
    return {rooms,plain,gallery,pick:picks.sort((a,b)=>a.distance-b.distance)[0]}
  })
  console.log(result)
  const {pick}=result
  assert.ok(pick&&result.plain&&result.rooms&&result.gallery)
  for(const offset of [-1.35,0,1.35]){
    const x=pick.x-pick.tz*4+pick.tx*offset,z=pick.z+pick.tx*4+pick.tz*offset
    await view({x,z,yaw:Math.atan2(pick.x-x,z-pick.z),pitch:Math.atan2(pick.dy,4),fov:39})
    const samples=[]
    // Switch off only the interior contribution. The camera and the baked
    // probe stay fixed to isolate the contribution from the room material.
    for(const enabled of [true,false]){
      const frame=await page.evaluate(on=>{
        if(!on)for(const {group} of sim.district.pages.values())group.traverse(o=>{
          const a=o.geometry?.attributes.aperture
          if(a){a.saved=a.array.slice();a.array.fill(0);a.needsUpdate=true}
        })
        return sim.stats.frames
      },enabled)
      await page.waitForFunction(f=>sim.stats.frames>f+3,frame)
      const shot=await page.screenshot({path:out+'/'+offset+'-'+enabled+'.png'})
      const sample=await page.evaluate(async({pick,src})=>{
        const {cam,stats,player,renderer}=sim
        const im=new Image()
        im.src='data:image/png;base64,'+src
        await im.decode()
        const c=document.createElement('canvas')
        c.width=im.width;c.height=im.height
        const ctx=c.getContext('2d')
        ctx.drawImage(im,0,0)
        const pixels=ctx.getImageData(0,0,c.width,c.height).data
        const v=a=>cam.position.clone().fromArray(a)
        const light=[]
        for(let j=10;j<90;j++)for(let i=10;i<90;i++){
          const p=v(pick.base).addScaledVector(v(pick.across),i/100).addScaledVector(v(pick.up),j/100).project(cam)
          if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=1)throw Error('opening outside viewport')
          const k=4*(Math.floor((1-p.y)*c.height/2)*c.width+Math.floor((p.x+1)*c.width/2))
          light.push((pixels[k]+pixels[k+1]+pixels[k+2])/3)
        }
        return {light,draws:stats.draws,free:player.free(player.x,player.z),lost:renderer.getContext().isContextLost()}
      },{pick,src:shot.toString('base64')})
      samples.push(sample)
    }
    await page.evaluate(()=>{
      for(const {group} of sim.district.pages.values())group.traverse(o=>{
        const a=o.geometry?.attributes.aperture
        if(a?.saved){a.array.set(a.saved);delete a.saved;a.needsUpdate=true}
      })
    })
    const [on,off]=samples
    assert.ok(on.free&&!on.lost&&!off.lost)
    assert.equal(on.draws,off.draws)
    const delta=on.light.map((v,i)=>v-off.light[i])
    const effect=delta.reduce((s,v)=>s+Math.abs(v),0)/delta.length
    console.log(offset,on.draws,effect)
    assert.ok(effect>2)
    rows.push({offset,draws:on.draws,effect,delta})
  }
  const motion=rows[0].delta.reduce((s,v,i)=>s+Math.abs(v-rows[2].delta[i]),0)/rows[0].delta.length
  console.log('motion',motion)
  assert.ok(motion>2)
  assert.deepEqual(errors,[])
  await writeFile(out+'/report.json',JSON.stringify({...result,rows:rows.map(({delta,...row})=>row),motion},null,2))
}finally{await browser.close()}
