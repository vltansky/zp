import * as T from 'three'
import {device} from './deviceProfile.ts'
import {winter} from './season.ts'
import {snowfall} from './wetness.ts'

// What feet, wheels and bodies have pressed into the snow around the player.
// One small wrapping height map follows the player: a place always lands on the
// same texel, so nothing is copied when the window moves, only the strip that
// leaves is wiped. Red is how far the snow is pressed, green the lip pushed up
// beside it. The ground, the drifts and the walking speed all read this map.
const block=32
const side=!winter?block:device.mobile?512:1024
const cell=device.mobile?.0625:.05
export const trailSpan=side*cell
const blocks=side/block
const wrap=(n:number,m:number)=>((n%m)+m)%m

/** Seconds of steady snowfall that fill a trail to the brim. */
export const refill=420

type Rect={x0:number;z0:number;x1:number;z1:number}
export class SnowTrail{
  readonly data=new Uint8Array(side*side*2)
  readonly texture=new T.DataTexture(this.data,side,side,T.RGFormat)
  private staging=new T.DataTexture(this.data,side,side,T.RGFormat)
  /** Centre x and z, texture repeats per metre, half the window. */
  readonly frame={value:new T.Vector4(0,0,1/trailSpan,trailSpan/2)}
  private used=new Uint8Array(blocks*blocks)
  private dirty:Rect[]=[]
  private box=new T.Box2()
  private bi=NaN
  private bj=NaN
  private due=0
  private row=0
  constructor(){
    for(const t of [this.texture,this.staging]){
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.magFilter=t.minFilter=T.LinearFilter
      t.generateMipmaps=false
      t.unpackAlignment=1
    }
    this.texture.needsUpdate=true
  }

  /** Keep the window around the player and wipe what has fallen out of it. */
  follow(x:number,z:number){
    const i=Math.round(x/cell/block),j=Math.round(z/cell/block)
    if(i===this.bi&&j===this.bj)return
    const far=!(Math.abs(i-this.bi)<blocks&&Math.abs(j-this.bj)<blocks)
    // Block columns first..first+blocks-1 stay. Each slot holds one of them.
    const first=i-blocks/2,top=j-blocks/2
    for(let b=0;b<blocks;b++)for(let a=0;a<blocks;a++){
      if(!this.used[b*blocks+a])continue
      const oldA=this.bi-blocks/2,oldB=this.bj-blocks/2
      const wasA=oldA+wrap(a-oldA,blocks),wasB=oldB+wrap(b-oldB,blocks)
      if(far||wasA<first||wasA>=first+blocks||wasB<top||wasB>=top+blocks)this.wipe(a,b)
    }
    this.bi=i;this.bj=j
    this.frame.value.x=i*block*cell;this.frame.value.y=j*block*cell
  }
  private wipe(a:number,b:number){
    for(let r=b*block;r<(b+1)*block;r++)this.data.fill(0,2*(r*side+a*block),2*(r*side+(a+1)*block))
    this.used[b*blocks+a]=0
    this.touch(a*block,b*block,(a+1)*block,(b+1)*block)
  }
  private inside(x:number,z:number,margin=0){
    const f=this.frame.value
    return Math.abs(x-f.x)<f.w-block*cell/2-margin&&Math.abs(z-f.y)<f.w-block*cell/2-margin
  }

  /** How far the snow is already pressed here, 0..1. */
  pressed(x:number,z:number){
    if(!this.inside(x,z))return 0
    return this.data[2*(wrap(Math.floor(z/cell),side)*side+wrap(Math.floor(x/cell),side))]/255
  }
  /** Anything pressed in this square? A cheap test on whole blocks. */
  marked(x:number,z:number,half:number){
    const f=this.frame.value
    const lowI=Math.floor(Math.max(x-half,f.x-f.w)/cell/block),highI=Math.ceil(Math.min(x+half,f.x+f.w)/cell/block)
    const lowJ=Math.floor(Math.max(z-half,f.y-f.w)/cell/block),highJ=Math.ceil(Math.min(z+half,f.y+f.w)/cell/block)
    for(let j=lowJ;j<highJ;j++)for(let i=lowI;i<highI;i++)if(this.used[wrap(j,blocks)*blocks+wrap(i,blocks)])return true
    return false
  }

  /** Press a rounded stroke from a to b, `half` wide on either side, with a lip around it. */
  stroke(ax:number,az:number,bx:number,bz:number,half:number,hard:number,lip:number){
    const rim=.05+Math.min(.16,half*.35),reach=half+2*rim
    if(!this.inside(ax,az,reach)||!this.inside(bx,bz,reach))return
    const dx=bx-ax,dz=bz-az,sq=dx*dx+dz*dz
    const i0=Math.floor((Math.min(ax,bx)-reach)/cell),i1=Math.ceil((Math.max(ax,bx)+reach)/cell)
    const j0=Math.floor((Math.min(az,bz)-reach)/cell),j1=Math.ceil((Math.max(az,bz)+reach)/cell)
    const soft=Math.min(.34,half*.9)
    for(let j=j0;j<j1;j++){
      const row=wrap(j,side)*side,z=(j+.5)*cell
      for(let i=i0;i<i1;i++){
        const x=(i+.5)*cell
        const t=sq?Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/sq)):0
        const d=Math.hypot(x-ax-t*dx,z-az-t*dz)-half
        if(d>=2*rim)continue
        const k=2*(row+wrap(i,side)),u=Math.min(1,Math.max(0,.5-d/soft)),v=hard*u*u*(3-2*u)
        const was=this.data[k],now=Math.max(was,Math.round(255*v))
        const crest=lip*Math.max(0,1-Math.abs(d-rim)/rim)
        this.data[k]=now
        // Whoever comes second tramples the lip the first one left.
        this.data[k+1]=Math.max(this.data[k+1]*(1-v),255*crest*(1-now/255))
      }
    }
    for(let j=Math.floor(j0/block);j<=Math.floor((j1-1)/block);j++)for(let i=Math.floor(i0/block);i<=Math.floor((i1-1)/block);i++)
      this.used[wrap(j,blocks)*blocks+wrap(i,blocks)]=1
    this.touch(i0,j0,i1,j1)
  }

  /** Falling snow fills everything evenly, a band of rows at a time. */
  settle(dt:number){
    if(!snowfall.value||dt<=0)return
    // One whole pass lowers every texel by one step of 255.
    this.due+=dt*snowfall.value*255/refill*blocks
    for(let n=Math.min(4,Math.floor(this.due));n>0;n--){
      this.due--
      const b=this.row;this.row=(this.row+1)%blocks
      let from=blocks,to=0
      for(let a=0;a<blocks;a++){
        if(!this.used[b*blocks+a])continue
        let left=0
        for(let r=b*block;r<(b+1)*block;r++)for(let k=2*(r*side+a*block),end=k+2*block;k<end;k++)
          if(this.data[k])left|=--this.data[k]
        if(!left)this.used[b*blocks+a]=0
        from=Math.min(from,a);to=a+1
      }
      if(to)this.touch(from*block,b*block,to*block,(b+1)*block)
    }
    this.due=Math.min(this.due,4)
  }

  // Rectangles in unwrapped texels, split where they cross the edge of the map.
  private touch(x0:number,z0:number,x1:number,z1:number){
    const w=x1-x0,h=z1-z0,x=wrap(x0,side),z=wrap(z0,side)
    for(const [u,wide] of x+w>side?[[x,side-x],[0,x+w-side]]:[[x,w]])
      for(const [v,high] of z+h>side?[[z,side-z],[0,z+h-side]]:[[z,h]])this.queue({x0:u,z0:v,x1:u+wide,z1:v+high})
  }
  private queue(r:Rect){
    const pad=8
    const near=this.dirty.find(q=>r.x0<=q.x1+pad&&r.x1>=q.x0-pad&&r.z0<=q.z1+pad&&r.z1>=q.z0-pad)
    if(!near){this.dirty.push(r);return}
    near.x0=Math.min(near.x0,r.x0);near.z0=Math.min(near.z0,r.z0)
    near.x1=Math.max(near.x1,r.x1);near.z1=Math.max(near.z1,r.z1)
  }
  /** Send only the changed rectangles to the graphics card. */
  flush(renderer:Pick<T.WebGLRenderer,'copyTextureToTexture'>){
    for(const r of this.dirty){
      this.box.min.set(r.x0,r.z0);this.box.max.set(r.x1,r.z1)
      renderer.copyTextureToTexture(this.staging,this.texture,this.box,this.box.min)
    }
    this.dirty.length=0
  }
}

export const snowTrail=new SnowTrail()
export const trailUniforms={snowTrail:{value:snowTrail.texture},trailFrame:snowTrail.frame}
export const trailShader=`
uniform sampler2D snowTrail;
uniform vec4 trailFrame;
// Pressed depth and raised lip, both 0..1. The rim of the window fades out.
vec2 trailAt(vec2 p){
  vec2 q=abs(p-trailFrame.xy);
  float edge=1.-smoothstep(.8,.92,max(q.x,q.y)/trailFrame.w);
  return edge>0.?textureLod(snowTrail,p*trailFrame.z,0.).rg*edge:vec2(0.);
}
const float trailTexel=${cell};
`
