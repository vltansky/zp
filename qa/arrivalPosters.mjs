// Run from the repo root when the preview camera, terrain or lighting changes.
// Render the same inline shader and geometry in Chromium at flight time zero.
import {readFile,writeFile} from 'node:fs/promises'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'
import {bakeSurface} from './arrivalSurface.mjs'
import {cityPayload} from '../cityPayload.mjs'
import {previewData,sheets,previewScript} from '../aerialPreview.mjs'

await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,'',{css:false,query:'',html:'<div id="loading"></div>'})
  const webp=async(src,x,y,w,h,quality,size=w)=>page.evaluate(async({src,x,y,w,h,quality,size})=>{
    const image=new Image()
    image.src=src
    await image.decode()
    const canvas=document.createElement('canvas')
    canvas.width=size;canvas.height=h*size/w
    canvas.getContext('2d').drawImage(image,x,y,w,h,0,0,canvas.width,canvas.height)
    return canvas.toDataURL('image/webp',quality).split(',')[1]
  },{src,x,y,w,h,quality,size})
  const photo=await readFile('assets/satellite.jpg','base64')
  const crop=await webp('data:image/jpeg;base64,'+photo,26,2,448,448,.76,384)
  await writeFile('assets/arrival-survey.webp',Buffer.from(crop,'base64'))
  const payload=cityPayload(),data=previewData(payload)
  for(const sheet of sheets){
    const image=await page.evaluate(bakeSurface,{sheet,data,satellite:'data:image/jpeg;base64,'+photo})
    await writeFile('assets/'+sheet[0]+'.webp',Buffer.from(image,'base64'))
  }
  const content=previewScript(payload,'inline').replaceAll('requestAnimationFrame(', '((fn)=>requestAnimationFrame(()=>fn(0)))(')
  await page.addStyleTag({content:'body{margin:0}canvas{display:block;width:100vw;height:100vh}'})
  for(const [name,width,height] of [['arrival',1280,640],['arrival-portrait',720,960]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>{document.getElementById('loading').animate=undefined})
    await page.addScriptTag({content})
    await page.waitForFunction(()=>document.querySelector('canvas')?.style.opacity==='1')
    // The worker signals GPU completion before the compositor necessarily
    // presents the canvas. Retry a uniform first paint instead of saving it.
    let png
    for(let i=0;i<12;i++){
      png=await page.screenshot()
      if(png.length>100000)break
      await page.waitForTimeout(100)
    }
    if(png.length<=100000)throw Error('No aerial detail on '+name)
    await page.evaluate(()=>window.zpArrival.dispose())
    const poster=await webp('data:image/png;base64,'+png.toString('base64'),0,0,width,height,.81)
    await writeFile('assets/'+name+'.webp',Buffer.from(poster,'base64'))
  }
  if(errors.length)throw Error(errors.join('\n'))
})
