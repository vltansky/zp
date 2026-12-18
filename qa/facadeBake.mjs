// Regenerate with node qa/facadeBake.mjs --write (Chrome and cwebp).
// Without --write, check every channel of the committed WebPs in Chrome.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright'

const asset=name=>new URL('../assets/'+name,import.meta.url)
const write=process.argv.includes('--write')
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  const brick=readFileSync(asset('brick_wall_diffuse.png')).toString('base64')
  const result=await page.evaluate(async data=>{
    const image=new Image()
    image.src='data:image/png;base64,'+data
    await image.decode()
    function noise(x,y,seed){
      let n=Math.imul(x+seed,0x1f123bb5)^Math.imul(y-seed,0x5f356495)
      n=Math.imul(n^(n>>>15),0x2c1b3c6d)
      n=Math.imul(n^(n>>>12),0x297a2d39)
      return ((n^(n>>>15))>>>0)/4294967296
    }

    function derivedMaps(image,kind){
      const canvas=document.createElement('canvas')
      const size=512
      canvas.width=canvas.height=size
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      ctx.drawImage(image,0,0,size,size)
      const source=ctx.getImageData(0,0,size,size)
      const normal=ctx.createImageData(size,size)
      const roughness=ctx.createImageData(size,size)
      const luminance=new Float32Array(size*size)
      for(let i=0;i<luminance.length;i++){
        const p=i*4
        luminance[i]=(source.data[p]*.2126+source.data[p+1]*.7152+source.data[p+2]*.0722)/255
      }
      const at=(x,y)=>luminance[((y+size)%size)*size+(x+size)%size]
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const i=y*size+x,p=i*4
        const grain=noise(x,y,73)-.5
        let dx=0,dy=0,rough=0
        if(kind==='brick'){
          // The source bond is a height cue: mortar sits below the brick face.
          const h=(xx,yy)=>Math.max(0,Math.min(1,(at(xx,yy)-.43)*3.4))
          dx=(h(x+1,y)-h(x-1,y))*.9+(noise(x,y,17)-.5)*.035
          dy=(h(x,y+1)-h(x,y-1))*.9+(noise(x,y,29)-.5)*.035
          rough=.82+grain*.08+(1-h(x,y))*.035
        }else{
          // Fine, low amplitude plaster grain; no directional trowel ridges at this scale.
          dx=(noise(x+1,y,101)-noise(x-1,y,101))*.58+(noise(x+3,y+2,137)-noise(x-3,y-2,137))*.22
          dy=(noise(x,y+1,101)-noise(x,y-1,101))*.58+(noise(x+2,y+3,137)-noise(x-2,y-3,137))*.22
          const patch=noise(x>>3,y>>3,211)
          rough=(kind==='stone'?.91:.88)+grain*.12+(patch<.045?.055:0)
        }
        // Canvas rows run down the wall, while V in the uploaded map runs up.
        const nx=-dx,ny=dy,nz=1
        const length=Math.hypot(nx,ny,nz)
        normal.data[p]=Math.round((nx/length*.5+.5)*255)
        normal.data[p+1]=Math.round((ny/length*.5+.5)*255)
        normal.data[p+2]=Math.round((nz/length*.5+.5)*255)
        normal.data[p+3]=255
        // Sparse damp and exposed-grit patches alter sheen without tinting the albedo.
        const damp=noise(x>>4,y>>4,307)<.025?-.09:0
        const value=Math.max(0,Math.min(1,rough+damp))
        roughness.data[p]=roughness.data[p+1]=roughness.data[p+2]=Math.round(value*255)
        roughness.data[p+3]=255
      }
      return {normal,roughness}
    }
    // Only brick relief reads the diffuse map. Plaster and stone use the
    // same seeded grain, but the stone has its own roughness baseline.
    const start=performance.now()
    const bond=derivedMaps(image,'brick')
    const plaster=derivedMaps(image,'plaster')
    const stone=derivedMaps(image,'stone')
    const ms=performance.now()-start
    const png=pixels=>{
      const c=document.createElement('canvas')
      c.width=c.height=512
      c.getContext('2d').putImageData(pixels,0,0)
      return c.toDataURL('image/png').split(',')[1]
    }
    if(png(plaster.normal)!==png(stone.normal))throw Error('Relief maps diverged')
    return {ms,maps:{brick_n:png(bond.normal),brick_r:png(bond.roughness),
      plaster_n:png(plaster.normal),plaster_r:png(plaster.roughness),stone_r:png(stone.roughness)}}
  },brick)
  let total=0
  for(const [key,png] of Object.entries(result.maps)){
    const file=asset('masonry_'+key+'.webp')
    const bytes=write?execFileSync('cwebp',['-quiet','-lossless','-m','6','-o','-','--','-'],{
      input:Buffer.from(png,'base64'),maxBuffer:2**21
    }):readFileSync(file)
    const mismatch=await page.evaluate(async ([png,webp])=>{
      const decode=async(type,src)=>{
        const image=new Image()
        image.src='data:image/'+type+';base64,'+src
        await image.decode()
        if(image.width!==512||image.height!==512)throw Error('Unexpected map dimensions')
        const c=document.createElement('canvas')
        c.width=c.height=512
        const ctx=c.getContext('2d')
        ctx.drawImage(image,0,0)
        return ctx.getImageData(0,0,512,512).data
      }
      const a=await decode('png',png),b=await decode('webp',webp)
      return a.findIndex((v,i)=>v!==b[i])
    },[png,bytes.toString('base64')])
    assert.equal(mismatch,-1,key+' pixel parity')
    if(write)writeFileSync(file,bytes)
    total+=bytes.length
    console.log(key,bytes.length)
  }
  console.log({total,originalKernelMs:result.ms})
}finally{
  await browser.close()
}
