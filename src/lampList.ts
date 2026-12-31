import type {Point} from './types.ts'

// Every lamp of the city in one small file. The build knows them all, while
// the page holds only the lamps of the districts it has downloaded.
const unit=.25

export function packLamps(lamps:Iterable<Point>){
  // Neighbours next to each other compress better.
  const cell=(v:number)=>Math.floor(v/128)
  const list=[...lamps].sort((a,b)=>cell(a[0])-cell(b[0])||cell(a[1])-cell(b[1])||a[0]-b[0]||a[1]-b[1])
  const out=new Int32Array(list.length*2)
  for(const [n,v] of list.flat().entries()){
    out[n]=Math.round(v/unit)
    if(!Number.isFinite(v)||out[n]!==Math.round(v/unit))throw Error('Lamp outside the packed range')
  }
  return out
}
export function unpackLamps(packed:Int32Array){
  return Float32Array.from(packed,v=>v*unit)
}

export type LampPlan={left:number;top:number;width:number;height:number;step:number}
export function lampPlan([left,top,right,bottom]:readonly [number,number,number,number],step:number):LampPlan{
  // An unlit rim: the clamped edge of the picture must not smear outwards.
  const rim=lampRadius+2*step
  return {left:left-rim,top:top-rim,step,width:Math.ceil((right-left+2*rim)/step),height:Math.ceil((bottom-top+2*rim)/step)}
}

// Standard roadside masts stand 39 m apart. Their dim edges overlap even
// on the opposite lane, without raising the peak directly below a lamp.
export const lampRadius=22
// The same pool of light that poolGrid in lampField.ts lays on street pages,
// so a district keeps its brightness when its page arrives.
export function lampPicture(lamps:Float32Array,{left,top,width,height,step}:LampPlan){
  const out=new Uint8Array(width*height)
  for(let n=0;n<lamps.length;n+=2){
    const u=(lamps[n]-left)/step-.5,v=(lamps[n+1]-top)/step-.5,r=lampRadius/step
    for(let j=Math.max(0,Math.ceil(v-r));j<=Math.min(height-1,v+r);j++)for(let i=Math.max(0,Math.ceil(u-r));i<=Math.min(width-1,u+r);i++){
      const q=((i-u)**2+(j-v)**2)/r**2
      if(q>=1)continue
      const k=j*width+i
      out[k]=Math.min(255,out[k]+255*(1-q)**2/(1+4*q)+.5)
    }
  }
  return out
}
