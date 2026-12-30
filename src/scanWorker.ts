import {writeScan} from './scanPixels.ts'
import {compress,halve,levelBytes} from './blockTexture.ts'

// Decodes square scans into the layers of one texture array.
export type ScanJob={scans:Blob[];size:number;channels:2|4;compact:boolean}
// Every level holds all layers in order. Without compression only the first
// exists, as RGBA or RG, and the GPU makes the rest.
export type ScanLayers={compressed:boolean;levels:Uint8Array<ArrayBuffer>[]}

// The page and its worker share one GPU process, so the answer holds for both.
function blocksSupported(){
  const gl=new OffscreenCanvas(1,1).getContext('webgl2')
  const supported=!!gl?.getExtension('EXT_texture_compression_bptc')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return supported
}

self.onmessage=async({data:{scans,size,channels,compact}}:{data:ScanJob})=>{
  try{
    const compressed=channels===4&&compact&&blocksSupported()
    const levels:Uint8Array<ArrayBuffer>[]=[]
    if(compressed)for(let side=size;side;side>>=1)levels.push(new Uint8Array(levelBytes(side)*scans.length))
    else levels.push(new Uint8Array(size*size*channels*scans.length))
    const canvas=new OffscreenCanvas(size,size)
    const ctx=canvas.getContext('2d',{willReadFrequently:true})!
    ctx.translate(0,size);ctx.scale(1,-1)
    for(const [layer,scan] of scans.entries()){
      const image=await createImageBitmap(scan)
      ctx.drawImage(image,0,0,size,size)
      image.close()
      let pixels=new Uint8Array(ctx.getImageData(0,0,size,size).data.buffer)
      if(!compressed){writeScan(levels[0],layer,pixels,channels);continue}
      for(let level=0,side=size;side;level++,side>>=1){
        if(level)pixels=halve(pixels,side*2)
        compress(pixels,side,levels[level],layer*levelBytes(side))
      }
    }
    self.postMessage({compressed,levels} satisfies ScanLayers,{transfer:levels.map(l=>l.buffer)})
  }catch(error){self.postMessage({error:String(error)})}
}
