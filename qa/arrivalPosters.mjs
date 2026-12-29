// Run from the repo root when the opening view, the map or the seasons change:
//   node qa/arrivalPosters.mjs
// Takes about three minutes without a graphics card.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import sharp from 'sharp'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'
import {arrivalScene} from './arrivalScene.mjs'
import {arrivalFraming} from '../src/arrivalFraming.ts'

const formats=[['',1440,720,26],['-portrait',810,1080,18]],seasons=['summer','winter']
await mkdir('dist',{recursive:true})
const data=arrivalScene(),satellite='data:image/jpeg;base64,'+await readFile('assets/satellite.jpg','base64')

// Houses that rise, in four sheets. No two crops on a sheet may touch,
// since each crop is cut from the sheet as a rectangle.
function divide(found,width,height,limit){
  const boxes=new Map()
  for(const [id,...box] of found.flat()){
    // Measured at twice the size, like the drawing.
    const [left,top,right,bottom]=box.slice(0,4).map((v,i)=>i<2?Math.floor(v/2):Math.ceil(v/2)),count=box[4]/4,distance=box[5]
    const seen=boxes.get(id)
    boxes.set(id,seen?{left:Math.min(left,seen.left),top:Math.min(top,seen.top),right:Math.max(right,seen.right),
      bottom:Math.max(bottom,seen.bottom),count:Math.min(count,seen.count),distance}:{left,top,right,bottom,count,distance})
  }
  // Room for the soft edge that scaling adds around a wall.
  const margin=3,sheets=[[],[],[],[]]
  const candidates=[...boxes].map(([id,b])=>({id,left:b.left-margin,top:b.top-margin,right:b.right+margin,bottom:b.bottom+margin,
    count:b.count,distance:b.distance}))
    .filter(b=>b.left>=0&&b.top>=0&&b.right<=width&&b.bottom<=height&&b.right-b.left>14&&b.bottom-b.top>11&&b.count>70)
    .sort((a,b)=>b.count-a.count)
  for(const box of candidates){
    const free=sheets.filter(sheet=>sheet.length<limit&&sheet.every(o=>
      o.right<=box.left||o.left>=box.right||o.bottom<=box.top||o.top>=box.bottom))
    free.sort((a,b)=>a.length-b.length)[0]?.push(box)
  }
  return sheets.map(sheet=>sheet.sort((a,b)=>a.distance-b.distance))
}

await withBrowser(async browser=>{
  const stages=await Promise.all(seasons.map(async season=>{
    const {page,errors}=await mount(browser,`import {arrivalStage} from './qa/arrivalRender.js'
      window.prepare=async(...input)=>{window.stage=await arrivalStage(...input)}`,{css:false,query:'',html:'<body></body>'})
    await page.evaluate(input=>window.prepare(...input),[data,season,satellite,arrivalFraming])
    return {season,page,errors}
  }))
  const layouts=[]
  for(const [suffix,width,height,limit] of formats){
    const found=[]
    for(const {page} of stages)found.push(await page.evaluate(size=>window.stage.visible(...size),[2*width,2*height]))
    const sheets=divide(found,width,height,limit),ids=sheets.map(sheet=>sheet.map(b=>b.id))
    const crops=sheets.map(sheet=>sheet.map(b=>[b.left,b.top,b.right-b.left,b.bottom-b.top]))
    layouts.push({width,height,sheets:crops})
    console.log(suffix||'landscape',ids.map(sheet=>sheet.length))
    await Promise.all(stages.map(async({season,page})=>{
      const name='arrival'+(season==='winter'?'-winter':'')+suffix,raw={width,height,channels:4}
      let previous,total=0
      for(let stage=0;stage<=4;stage++){
        const png=await page.evaluate(input=>window.stage.render(...input),[2*width,2*height,ids,stage])
        const pixels=await sharp(Buffer.from(png,'base64')).resize(width,height,{kernel:'cubic'}).ensureAlpha().raw().toBuffer()
        let layer=pixels,stray=0
        if(previous){
          layer=Buffer.alloc(pixels.length)
          const cut=new Uint8Array(width*height)
          for(const [left,top,w,h] of crops[stage-1])for(let y=top;y<top+h;y++)cut.fill(1,y*width+left,y*width+left+w)
          for(let i=0;i<cut.length;i++){
            if(pixels.readUInt32LE(4*i)===previous.readUInt32LE(4*i))continue
            if(cut[i])pixels.copy(layer,4*i,4*i,4*i+4)
            else stray++
          }
        }
        const out='assets/'+name+(stage?'-'+stage:'')+'.webp'
        const {size}=await sharp(layer,{raw}).webp({quality:stage?74:72,effort:6}).toFile(out)
        total+=size
        console.log(out,Math.round(size/1024)+' KB',stray?stray+' pixels changed outside the crops':'')
        previous=pixels
      }
      console.log(name,Math.round(total/1024)+' KB')
      await sharp(previous,{raw}).png().toFile('dist/'+name+'-complete.png')
    }))
  }
  await writeFile('assets/arrival-layout.json',JSON.stringify(layouts)+'\n')
  const errors=stages.flatMap(s=>s.errors)
  if(errors.length)throw Error(errors.join('\n'))
})
