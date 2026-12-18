// Repaint registration plates baked into third-party car textures with the
// same Zaporizhzhia plate the game draws (src/regPlates.ts). Rects and the
// plate's reading direction in texture pixels are listed in bakedPlates.json.
// Run once from apps/zp after replacing a source model: node data/repaintPlates.mjs
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const specs=JSON.parse(readFileSync('data/bakedPlates.json','utf8')).plates
const {outputFiles:[bundle]}=await build({entryPoints:['src/regPlates.ts'],bundle:true,write:false,format:'iife',globalName:'regPlates'})

function parse(file){
  const b=readFileSync(file),n=b.readUInt32LE(12)
  const json=JSON.parse(b.toString('utf8',20,20+n)),bin=b.subarray(28+n)
  return {json,views:json.bufferViews.map(v=>bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength))}
}

// Pack the views again in order. Accessors keep their view indices.
function write(file,json,views){
  const pad=n=>(4-n%4)%4
  let offset=0
  const parts=views.map((view,i)=>{
    json.bufferViews[i].byteOffset=offset
    json.bufferViews[i].byteLength=view.length
    offset+=view.length+pad(view.length)
    return Buffer.concat([view,Buffer.alloc(pad(view.length))])
  })
  json.buffers[0].byteLength=offset
  let text=JSON.stringify(json);text+=' '.repeat(pad(Buffer.byteLength(text)))
  const head=Buffer.alloc(20),chunk=Buffer.from(text),binHead=Buffer.alloc(8)
  head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4)
  head.writeUInt32LE(20+chunk.length+8+offset,8)
  head.writeUInt32LE(chunk.length,12);head.writeUInt32LE(0x4e4f534a,16)
  binHead.writeUInt32LE(offset,0);binHead.writeUInt32LE(0x004e4942,4)
  writeFileSync(file,Buffer.concat([head,chunk,binHead,...parts]))
}

const browser=await chromium.launch({channel:'chrome'})
const page=await browser.newPage()
await page.addScriptTag({content:bundle.text})
const fleet=await page.evaluate(()=>regPlates.fleetPlates)
const hashes={}
for(const asset of new Set(specs.map(s=>s.asset))){
  const {json,views}=parse(asset)
  for(const image of new Set(specs.filter(s=>s.asset===asset).map(s=>s.image))){
    const {bufferView,mimeType}=json.images[image]
    const plates=specs.filter(s=>s.asset===asset&&s.image===image)
    const data=await page.evaluate(async({bytes,mimeType,plates})=>{
      const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],{type:mimeType}))
      const canvas=new OffscreenCanvas(bitmap.width,bitmap.height),c=canvas.getContext('2d')
      c.drawImage(bitmap,0,0)
      for(const {rect:[x0,y0,x1,y1],right:[rx,ry],down:[dx,dy],number} of plates){
        c.save()
        c.beginPath();c.rect(x0,y0,x1-x0,y1-y0);c.clip()
        c.setTransform(rx,ry,dx,dy,rx<0||dx<0?x1:x0,ry<0||dy<0?y1:y0)
        regPlates.drawPlate(c,number,'private',Math.abs(rx?x1-x0:y1-y0),Math.abs(dx?x1-x0:y1-y0))
        c.restore()
      }
      const blob=await canvas.convertToBlob({type:mimeType,quality:.92})
      const raw=new Uint8Array(await blob.arrayBuffer())
      let text='';for(const v of raw)text+=String.fromCharCode(v)
      return btoa(text)
    },{bytes:views[bufferView].toString('base64'),mimeType,plates:plates.map(p=>({...p,number:fleet[p.model]}))})
    views[bufferView]=Buffer.from(data,'base64')
    hashes[asset+'#'+image]=createHash('sha256').update(views[bufferView]).digest('hex')
  }
  write(asset,json,views)
  console.log(asset,'repainted')
}
await browser.close()
writeFileSync('data/bakedPlates.lock.json',JSON.stringify(hashes,null,1)+'\n')

