import {device,type DeviceBudget} from './deviceProfile.ts'

const originals=new Map<string,string>()

// Vite calls this once per textured asset. The preload and both scenes must
// receive the same URL. Recovery downsizes the phone images to 128px
// in fitTextures without first decoding the original desktop images.
export function modelUrl(original:string,packed:string,budget:DeviceBudget=device){
  if(!budget.mobile)return original
  originals.set(packed,original)
  return packed
}

export function originalModel(url:string){
  return originals.get(url)
}

// The scaled size, or undefined when the image already fits.
export function fitSize(width:number,height:number,max:number):[number,number]|undefined{
  if(!(width>0&&height>0)||Math.max(width,height)<=max)return
  const k=max/Math.max(width,height)
  return [Math.max(1,Math.round(width*k)),Math.max(1,Math.round(height*k))]
}
