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
// Generate soft cumulus banks once, outside the game. All browser movement is CSS.
async function clouds(){
  const width=512,height=320,data=Buffer.alloc(width*height*4)
  const hash=(x,y)=>{
    const n=Math.sin(x*127.1+y*311.7)*43758.5453
    return n-Math.floor(n)
  }
  const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t)
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y)
    return mix(mix(hash(i,j),hash(i+1,j),x-i),mix(hash(i,j+1),hash(i+1,j+1),x-i),y-j)
  }
  const field=(x,y)=>{
    let sum=0
    for(let i=0;i<6;i++)sum+=noise(x*2**i/86+9,y*2**i/58+7)*.53**i
    return Math.max(0,Math.min(1,(sum-1.16)*2.3))
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const offset=(x+y*width)*4
    const cloud=field(x,y),shadow=field(x-9,y-15)*(1-cloud)
    const tone=cloud>0?255:44
    data.set([tone,tone,cloud>0?250:65,Math.round(cloud>0?cloud*132:shadow*41)],offset)
  }
  await sharp(data,{raw:{width,height,channels:4}}).blur(1.1).resize(384).webp({quality:55,alphaQuality:50}).toFile('assets/arrival-clouds.webp')
}
await clouds()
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
  const layouts=[]
  for(const [name,width,height] of [['arrival',1440,720],['arrival-portrait',810,1080]]){
    const sheets=await page.evaluate(async({width,height})=>{
      const canvas=Object.assign(document.createElement('canvas'),{width,height})
      const {sheets,render}=await window.bake(canvas)
      window.renderStage=render
      return sheets
    },{width,height})
    layouts.push({width,height,sheets})
    console.log(sheets.map(sheet=>sheet.length))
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
  await writeFile('assets/arrival-layout.json',JSON.stringify(layouts)+'\n')
  if(errors.length)throw Error(errors.join('\n'))
})
