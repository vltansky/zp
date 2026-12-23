// Run from the repo root when the preview camera, terrain or lighting changes.
// Pass --posters-only to reuse the existing terrain textures.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import sharp from 'sharp'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'
import {bakeSurface} from './arrivalSurface.mjs'
import {cityPayload} from '../cityPayload.mjs'
import {previewData,sheets,posterScript} from '../aerialPreview.mjs'

await mkdir('dist',{recursive:true})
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
  if(!process.argv.includes('--posters-only')){
    const photo=await readFile('assets/satellite.jpg','base64')
    const crop=await webp('data:image/jpeg;base64,'+photo,26,2,448,448,.76,304)
    await writeFile('assets/arrival-survey.webp',Buffer.from(crop,'base64'))
    const payload=cityPayload(),data=previewData(payload)
    for(const sheet of sheets){
      const image=await page.evaluate(bakeSurface,{sheet,data,satellite:'data:image/jpeg;base64,'+photo})
      await writeFile('assets/'+sheet[0]+'.webp',Buffer.from(image,'base64'))
    }
  }
  await page.addScriptTag({content:posterScript()})
  for(const [name,width,height] of [['arrival',1440,720],['arrival-portrait',810,1080]]){
    await page.evaluate(async({width,height})=>{
      const canvas=Object.assign(document.createElement('canvas'),{width,height})
      window.renderStage=await window.bake(canvas)
    },{width,height})
    let previous
    for(let stage=0;stage<=4;stage++){
      const png=await page.evaluate(stage=>window.renderStage(stage),stage)
      const raw={width,height,channels:4}
      const pixels=await sharp(Buffer.from(png,'base64')).ensureAlpha().raw().toBuffer()
      const layer=Buffer.from(pixels)
      if(previous)for(let i=0;i<pixels.length;i+=4){
        if(pixels.readUInt32LE(i)===previous.readUInt32LE(i))layer.writeUInt32LE(0,i)
      }
      const out='assets/'+name+(stage?'-'+stage:'')+'.webp'
      await sharp(layer,{raw}).webp({quality:72}).toFile(out)
      console.log(out)
      previous=pixels
    }
    await sharp(previous,{raw:{width,height,channels:4}}).resize(720).png().toFile('dist/'+name+'-complete.png')
  }
  if(errors.length)throw Error(errors.join('\n'))
})
