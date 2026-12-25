import * as T from 'three'
import {device} from './deviceProfile.ts'
import satellite from '../assets/satellite.jpg'
import {applyCover} from './groundCover.ts'

export const aerial=new T.DataTexture()

export async function preloadAerial(){
  const image=new Image()
  image.src=satellite
  await image.decode()
  return image
}

// The embedded grid and the existing Sentinel color composite cover the same
// rectangle. Upload them together to stay within the WebGL2 sampler limit.
export async function prepareAerial(cover:string|Uint8Array,ready?:Promise<HTMLImageElement>){
  const image=await (ready??preloadAerial())
  const {width,height}=image
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')!
  ctx.translate(0,height);ctx.scale(1,-1)
  ctx.drawImage(image,0,0)
  const {data}=ctx.getImageData(0,0,width,height)
  canvas.width=canvas.height=0
  applyCover(data,width,height,typeof cover==='string'?atob(cover):cover)
  let pixels=new Uint8Array(data.buffer),outWidth=width,outHeight=height
  if(Math.max(width,height)>device.textureSize){
    const scale=device.textureSize/Math.max(width,height)
    outWidth=Math.round(width*scale);outHeight=Math.round(height*scale)
    const resized=new Uint8Array(outWidth*outHeight*4)
    // Downsample straight RGBA directly so zero-alpha vegetation texels keep RGB intact.
    for(let y=0;y<outHeight;y++){
      const sy=(y+.5)/outHeight*height-.5
      const y0=Math.max(0,Math.floor(sy)),y1=Math.min(height-1,y0+1),fy=Math.max(0,sy-y0)
      for(let x=0;x<outWidth;x++){
        const sx=(x+.5)/outWidth*width-.5
        const x0=Math.max(0,Math.floor(sx)),x1=Math.min(width-1,x0+1),fx=Math.max(0,sx-x0)
        const i00=(y0*width+x0)*4,i10=(y0*width+x1)*4,i01=(y1*width+x0)*4,i11=(y1*width+x1)*4
        const w00=(1-fx)*(1-fy),w10=fx*(1-fy),w01=(1-fx)*fy,w11=fx*fy
        const o=(y*outWidth+x)*4
        for(let c=0;c<4;c++)resized[o+c]=Math.round(data[i00+c]*w00+data[i10+c]*w10+data[i01+c]*w01+data[i11+c]*w11)
      }
    }
    pixels=resized
  }
  aerial.image={data:pixels,width:outWidth,height:outHeight}
  aerial.colorSpace=T.SRGBColorSpace
  aerial.generateMipmaps=true
  aerial.minFilter=T.LinearMipmapLinearFilter
  aerial.magFilter=T.LinearFilter
  aerial.anisotropy=Math.min(4,device.anisotropy)
  aerial.needsUpdate=true
}

// Raster registration follows the Sentinel capture, independent of world bounds.
export const aerialSampling=`
vec2 aerialUV(vec2 p){
  vec2 uv=(p-vec2(-4114.,-3336.))/vec2(11445.,10563.);
  return vec2(uv.x,1.-uv.y);
}
float aerialWeight(vec2 uv){
  vec2 outside=max(-uv,uv-1.)*vec2(11445.,10563.);
  return 1.-smoothstep(0.,55.,max(outside.x,outside.y));
}
`
