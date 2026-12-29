import type {WallCache} from './wallCache.ts'
import {ageWall,type Wear} from './residentialWear.ts'
import type {Point} from './types.ts'
import {device} from './deviceProfile.ts'
import {runoff} from './runoff.ts'

type Surface={positions:number[]}
type Sample=[batch:Surface,index:number,x:number,y:number]
type Ledge=[center:number,y:number,width:number,height:number,depth:number]
const maxLimit=1024

// Footprints are clockwise in game coordinates. An inward turn has the
// opposite winding. Ignore short notches such as an offset in the plinth.
export function corner(a:Point,b:Point,c:Point){
  const dx=b[0]-a[0],dz=b[1]-a[1],u=c[0]-b[0],v=c[1]-b[1]
  const d=Math.hypot(dx,dz),e=Math.hypot(u,v)
  return Math.min(d,e)>1.4&&dx*v-dz*u>.38*d*e
}

export class Wall{
  length:number
  bottom:number
  top:number
  base:number
  end:number
  left:boolean
  right:boolean
  wear?:Wear
  samples:Sample[]=[]
  ledges:Ledge[]=[]
  x=0
  y=0
  w=0
  h=0
  scale=1
  constructor(length:number,bottom:number,top:number,base:number,end:number,left:boolean,right:boolean){
    this.length=length;this.bottom=bottom;this.top=top
    this.base=base;this.end=end;this.left=left;this.right=right
  }
  vertex(batch:Surface,x:number,y:number,position:number){
    this.samples.push([batch,position/3*2,Math.max(0,Math.min(x,this.length)),Math.max(this.bottom,Math.min(this.top,y))])
  }
  box(x:number,y:number,width:number,height:number,depth:number,thickness:number){
    // A railing floats in front of the wall. Only shelves that actually
    // return to it should leave a contact band on the plaster.
    if(width<.42||depth<.135||depth-thickness>.19||thickness<.095||y<this.bottom||y>this.top+.6)return
    this.ledges.push([x,y,width,height,Math.min(2,depth)])
  }
  raster(data:Uint8Array,stride:number){
    const {w,h,x,y,scale,length,bottom}=this
    const unit=1/scale,rows=new Float64Array(h)
    let level=NaN
    for(let i=0;i<w;i++){
      const along=i*unit
      const edge=Math.max(0,Math.min(this.left?along:8,this.right?length-along:8))
      const cornerLight=1-.34/(1+edge*.91+edge*edge*.14)
      const grade=this.base+(this.end-this.base)*along/length
      // Level ground shades every column alike.
      if(i===0||level!==grade)for(let j=0;j<h;j++){
        const up=Math.max(0,bottom+j*unit-grade)
        rows[j]=1-.32/(1+up*2.25+up*up*.72)
      }
      level=grade
      for(let j=0,k=y*stride+x+i;j<h;j++,k+=stride)data[k]=Math.round(255*rows[j]*cornerLight)
    }
    for(const [cx,base,width,height,depth] of this.ledges){
      const radius=depth*1.91+.105
      const l=Math.max(0,Math.floor((cx-width*.5-radius)*scale))
      const r=Math.min(w-1,Math.ceil((cx+width*.5+radius)*scale))
      const lo=Math.max(0,Math.floor((base-bottom-radius)*scale))
      const hi=Math.min(h-1,Math.ceil((base+height-bottom+.33*radius)*scale))
      for(let j=lo;j<=hi;j++){
        const vertical=base-bottom-j*unit
        const dy=Math.max(0,vertical,(-vertical-height)*3)
        const row=(y+j)*stride+x
        for(let i=l;i<=r;i++){
          const dx=Math.max(0,Math.abs(i*unit-cx)-width*.5)*1.48
          const d2=(dx*dx+dy*dy)/(radius*radius)
          if(d2>=1)continue
          // Model the decrease in blocked sky below a ledge. Keep the
          // strongest joint instead of multiplying overlapping trim pieces.
          const attenuation=(1-d2)/(1+8*d2)
          const value=255-Math.round((depth>.32?139:82)*attenuation)
          data[row+i]=Math.min(data[row+i],value)
        }
      }
    }
  }
}

export class Facades{
  walls:Wall[]=[]
  density:number
  limit:number
  constructor(lod:number,limit=Math.min(maxLimit,device.textureSize)){this.density=lod===0?7:2.5;this.limit=limit}
  face(...args:ConstructorParameters<typeof Wall>){
    const wall=new Wall(...args)
    this.walls.push(wall)
    return wall
  }
  pack(cache?:WallCache){
    // Shelf order is stable for equal-height walls. The unused first row
    // supplies a neutral sample for all geometry outside wall charts.
    const walls=this.walls.filter(w=>w.samples.length).sort((a,b)=>(b.top-b.bottom)-(a.top-a.bottom))
    if(!walls.length)return
    const limit=this.limit
    let width=limit,height=0,scale=this.density
    for(;;){
      let x=1,y=2,row=0,right=0
      for(const w of walls){
        w.scale=scale
        w.w=Math.ceil(w.length*scale)+1
        w.h=Math.ceil((w.top-w.bottom)*scale)+1
        if(x+w.w>=limit){x=1;y+=row+2;row=0}
        w.x=x;w.y=y
        row=Math.max(row,w.h)
        x+=w.w+2
        right=Math.max(right,x-1)
      }
      height=y+row+1
      if(height<=limit&&right<=limit){width=right;break}
      // Only pathological geometry can exceed a page at this point.
      // Fall back to the shared wall materials without an incomplete atlas.
      if(scale<.1)return
      scale*=.78
    }
    const bake=()=>{
      const data=new Uint8Array(width*height).fill(255)
      const weather=new Uint8Array(width*height).fill(255)
      for(const w of walls){
        w.raster(data,width)
        runoff(weather,width,w.x,w.y,w.scale,w.bottom,w.length,w.top,w.ledges)
        if(w.wear)ageWall(weather,width,w,w.wear)
      }
      return {data,weather}
    }
    const {data,weather}=cache?cache.layers(walls,width,height,bake):bake()
    const coordinates=new Map<Surface,Float32Array>()
    for(const w of walls){
      for(const [surface,k,x,y] of w.samples){
        let uv=coordinates.get(surface)
        if(!uv){
          uv=new Float32Array(surface.positions.length/3*2)
          coordinates.set(surface,uv)
        }
        uv[k]=(w.x+.5+x*scale)/width
        uv[k+1]=(w.y+.5+(y-w.bottom)*scale)/height
      }
    }
    return {data,weather,width,height,coordinates}
  }
}
