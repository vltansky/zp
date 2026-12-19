import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {withBrowser,openGame} from './harness.mjs'

const views=JSON.parse(await readFile('qa/shopViews.json','utf8'))
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:process.argv[2],viewport:{width:1120,height:680},console:true,frames:4})
  const frame=await page.evaluate(p=>{
    const {district,city,jump,stats}=sim
    document.body.classList.add('clean')
    jump({...city.places[0],p:[p.x,p.z],target:[p.x+Math.sin(p.yaw),p.z-Math.cos(p.yaw)]},p)
    return stats.frames
  // shop55 framed Аптека АНЦ (node 13890822901), an unsigned frontage since
  // the 2016 era filter in src/eraShops.ts (2f61e40). shop0 is a period tenant.
  },views.find(p=>p.id==='shop0'))
  await page.waitForFunction(f=>sim.stats.frames>f+14&&!sim.district.queue.length&&!sim.glazing.busy,frame)
  // This browser is disposable. Recolour only the display atlas to check the
  // real projection through the transom and glazing, after GPU upload and tone mapping.
  const marked=await page.evaluate(()=>{
    let atlas
    for(const {group} of sim.district.pages.values()){
      group.traverse(o=>{
        if(atlas||!o.material?.emissiveMap)return
        const shader={uniforms:{},vertexShader:'',fragmentShader:''}
        o.material.onBeforeCompile(shader,sim.renderer)
        atlas=shader.uniforms.shopRooms?.value
      })
      if(atlas)break
    }
    const c=atlas.image.getContext('2d')
    const {width,height}=atlas.image
    c.clearRect(0,0,width,height)
    for(let i=0;i<4;i++){
      c.fillStyle='#ff0808';c.fillRect(0,i*256,width,128)
      c.fillStyle='#0808ff';c.fillRect(0,i*256+128,width,128)
    }
    atlas.needsUpdate=true
    return sim.stats.frames
  })
  await page.waitForFunction(f=>sim.stats.frames>f+3,marked)
  const result=await page.evaluate(async data=>{
    const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+data)).blob())
    const g=document.createElement('canvas').getContext('2d')
    g.canvas.width=bitmap.width;g.canvas.height=bitmap.height
    g.drawImage(bitmap,0,0);bitmap.close()
    const pixels=g.getImageData(300,275,480,215).data
    let red=0,blue=0,r=0,b=0
    for(let k=0;k<pixels.length;k+=4){
      const y=Math.floor(k/(4*480))
      if(pixels[k]>pixels[k+2]+60&&pixels[k]>pixels[k+1]+60){red++;r+=y}
      if(pixels[k+2]>pixels[k]+60&&pixels[k+2]>pixels[k+1]+60){blue++;b+=y}
    }
    return {red,blue,top:r/red,bottom:b/blue}
  },(await page.screenshot()).toString('base64'))
  console.log(result)
  assert.ok(result.red>2000&&result.blue>2000)
  assert.ok(result.top+30<result.bottom,'upper shelves must render above the lower shelves')
  assert.deepEqual(errors,[])
})
