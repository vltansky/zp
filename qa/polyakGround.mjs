// Use real masks from the worker painter, independent of which pages happen
// to be resident during the traversal and of the graphics quality setting.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {polyakWalk} from './polyakWalk.ts'

const {outputFiles}=await build({stdin:{contents:`
  export {World,size} from './src/geography.ts'
  export {paint} from './src/groundGrid.ts'
`,resolveDir:process.cwd()},write:false,bundle:true,format:'iife',globalName:'ground'})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:outputFiles[0].text})
  const city=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
  delete city.green2016
  const report=await page.evaluate(({city,path})=>{
    const {World,size,paint}=ground
    const w=new World(city),canvas=new OffscreenCanvas(1,1)
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    return [8,3,1].map((res,lod)=>{
      const gaps=[]
      let cell,length=0,start
      for(const [i,[x,z]] of path.slice(1).entries()){
        const [a,b]=path[i],d=Math.hypot(x-a,z-b),steps=Math.ceil(d/.1)
        for(let j=0;j<steps;j++){
          const t=(j+.5)/steps,u=a+(x-a)*t,v=b+(z-b)*t
          const next=w.near(u,v)
          if(next!==cell){cell=next;paint(w,cell,lod,canvas)}
          const px=Math.floor((u-cell.i*size+1)*res),pz=Math.floor((v-cell.j*size+1)*res)
          const [r,g,blue]=ctx.getImageData(px,pz,1,1).data
          // Follow the stop-ground audit's grass threshold. Compacted earth
          // counts as a path, a half-covered boundary pixel can mix materials.
          if(r>75&&g+blue<80)start??=length
          else if(start!==undefined){
            if(length-start>=.7)gaps.push([start,length].map(n=>Number(n.toFixed(2))))
            start=undefined
          }
          length+=d/steps
        }
      }
      if(start!==undefined)gaps.push([start,length])
      return {lod,length,gaps}
    })
  },{city,path:polyakWalk})
  console.log(JSON.stringify(report))
  for(const {gaps} of report)assert.deepEqual(gaps,[])
}finally{await browser.close()}
