import {DataUtils} from 'three'
import {size} from './grid.ts'
import {buildingStyle} from './buildingStyle.ts'
import {decodeCrowns} from './treeSurvey.ts'
import {patches} from './woodland.ts'
import type {World} from './geography.ts'
import type {Building} from './types.ts'

// Sunlight reflected once by lit walls, roofs and ground around the player.
// skyTransfer.ts already bakes how much sky a surface loses, but not where the
// sun stands. This field adds the missing half: the shaded side of a street
// brightens when the wall across the road is in the sun, with its colour.
//
// Probes stand on a world-aligned lattice, so a moved window repeats the same
// values wherever it overlaps the last one.
export const probeStep=4,probes=64,layers=8
export const windowSide=probeStep*probes
// Quadratic spacing: dense along the pavement, sparse above the roofs.
export const layerTop=60
const layerHeight=(n:number)=>layerTop*(n/(layers-1))**2

const cell=2,pad=30,side=windowSide/cell+2*pad
const open=-1e4
// Windows, balconies and joints reflect less than the plaster between them.
const facade=.8
const soil=[.21,.19,.16],roofing=[.24,.23,.22]
const rayCount=40
// Even directions over the whole sphere. Every probe uses the same set: noise
// between neighbours would be more visible than a small shared bias.
const rays=Array.from({length:rayCount},(_,n)=>{
  const y=1-2*(n+.5)/rayCount,r=Math.sqrt(1-y*y),a=n*Math.PI*(3-Math.sqrt(5))
  return [r*Math.cos(a),y,r*Math.sin(a)] as const
})
// Short strides first, for the wall beside the pavement. No stride may jump
// over a twelve-metre block.
const strides:number[]=[]
for(let t=2.5,s=2;t<pad*cell-1;t+=s,s=Math.min(8,s*1.25))strides.push(t)
// Probes stand on raster cells and no stride leaves the padding, so each ray
// is a fixed list of raster offsets without bounds checks. Rays
// above the highest roof end early.
const steps=strides.length
const offsets=new Int32Array(rayCount*steps),climbs=new Float32Array(rayCount*steps)
rays.forEach(([rx,ry,rz],n)=>strides.forEach((t,k)=>{
  offsets[n*steps+k]=Math.round(rz*t/cell)*side+Math.round(rx*t/cell)
  climbs[n*steps+k]=ry*t
}))
// Corners beyond this radius never show: the shader fades out before them.
const seen=30
const linear=Array.from({length:256},(_,n)=>n<11?n/3294.6:((n/255+.055)/1.055)**2.4)

export type BounceJob={light:true;id:number;x:number;z:number;sun:[number,number,number]}
export type BounceData={x:number;z:number;base:number;texels:Uint16Array}
export type Block={p:Building['p'];height:number;tint:number}
export type Crown=readonly [x:number,z:number,height:number,spread:number]
type Ground=(x:number,z:number)=>number

// x and z are the window's corner probe. `sun` points at the sun.
export function traceBounce(x0:number,z0:number,[sx,sy,sz]:readonly number[],ground:Ground,blocks:Iterable<Block>,crowns:Iterable<Crown>):BounceData{
  const left=x0-pad*cell,top=z0-pad*cell,total=side*side
  const base=Math.round(ground(x0+windowSide/2,z0+windowSide/2))
  // Terrain bends over tens of metres. Sample it on the probe lattice only.
  const land=new Float32Array(total)
  for(let j=0;j<side;j+=2)for(let i=0;i<side;i+=2){
    const at=j*side+i,h=ground(left+i*cell,top+j*cell)-base
    land[at]=land[at+1]=land[at+side]=land[at+side+1]=h
  }
  const roof=new Float32Array(total).fill(open),tint=new Uint32Array(total)
  const outX=new Float32Array(total),outZ=new Float32Array(total)
  for(const block of blocks)raise(block)
  function raise({p,height,tint:colour}:Block){
    let grade=0,area=0,lo=side,hi=0
    for(let n=0,m=p.length-1;n<p.length;m=n++){
      const [a,c]=p[m],[b,d]=p[n]
      area+=a*d-b*c
      grade+=(ground(b,d)-base)/p.length
      const row=(d-top)/cell
      lo=Math.min(lo,row);hi=Math.max(hi,row)
    }
    const eaves=grade+height,cuts:number[]=[]
    for(let j=Math.max(0,Math.ceil(lo));j<Math.min(side,hi);j++){
      const z=top+j*cell
      cuts.length=0
      for(let n=0,m=p.length-1;n<p.length;m=n++){
        const [a,c]=p[m],[b,d]=p[n]
        if((c>z)!==(d>z))cuts.push((a+(b-a)*(z-c)/(d-c)-left)/cell)
      }
      cuts.sort((a,b)=>a-b)
      for(let n=1;n<cuts.length;n+=2){
        for(let i=Math.max(0,Math.ceil(cuts[n-1]));i<Math.min(side,cuts[n]);i++){
          const at=j*side+i
          if(eaves>roof[at]){roof[at]=eaves;tint[at]=colour;outX[at]=outZ[at]=0}
        }
      }
    }
    // Stamp each wall's true outward normal on the cells just inside it. The
    // raster's own steps would light an oblique street from the wrong side.
    const turn=area>0?1:-1
    for(let n=0,m=p.length-1;n<p.length;m=n++){
      const [a,c]=p[m],[b,d]=p[n],long=Math.hypot(b-a,d-c)
      if(long<.5)continue
      const nx=turn*(d-c)/long,nz=-turn*(b-a)/long
      for(let s=.5;s<long;s+=1){
        const i=Math.round((a+(b-a)*s/long-nx-left)/cell),j=Math.round((c+(d-c)*s/long-nz-top)/cell)
        if(i<0||j<0||i>=side||j>=side)continue
        const at=j*side+i
        if(roof[at]===eaves){outX[at]=nx;outZ[at]=nz}
      }
    }
  }
  // Height below which each cell stands in a building's shadow.
  const flat=Math.max(1e-3,Math.hypot(sx,sz)),rise=sy/flat,ux=sx/flat,uz=sz/flat
  let highest=open
  for(const h of roof)highest=Math.max(highest,h)
  const dusk=new Float32Array(total)
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const at=j*side+i
    let line=open
    for(let d=cell;d<160&&highest-d*rise>Math.max(line,land[at]);d+=cell){
      const u=Math.round(i+ux*d/cell),v=Math.round(j+uz*d/cell)
      if(u<0||v<0||u>=side||v>=side)break
      line=Math.max(line,roof[v*side+u]-d*rise)
    }
    dusk[at]=line
  }
  const lit=(at:number,y:number)=>Math.max(0,Math.min(1,(y-dusk[at])/3+.5))
  // Leaves keep most sun off the ground beside the trunk, along the shadow.
  const shade=new Float32Array(total).fill(1)
  for(const [x,z,height,spread] of crowns){
    const reach=Math.min(40,height*.62/Math.max(.05,rise)),r=spread/2/cell
    const ci=(x-ux*reach-left)/cell,cj=(z-uz*reach-top)/cell
    for(let j=Math.max(0,Math.ceil(cj-r));j<Math.min(side,cj+r);j++)
      for(let i=Math.max(0,Math.ceil(ci-r));i<Math.min(side,ci+r);i++)
        if((i-ci)**2+(j-cj)**2<r*r)shade[j*side+i]=.3
  }

  const count=probes*probes*layers,colour=new Float32Array(count*3),toward=new Float32Array(count*3)
  const hidden=new Uint8Array(count),grade=new Float32Array(probes*probes)
  for(let j=0;j<probes;j++)for(let i=0;i<probes;i++){
    const ci=i*probeStep/cell+pad,cj=j*probeStep/cell+pad,column=cj*side+ci
    grade[j*probes+i]=land[column]
    if((i-probes/2)**2+(j-probes/2)**2>seen*seen)continue
    for(let l=0;l<layers;l++){
      const n=(l*probes+j)*probes+i,y=land[column]+layerHeight(l)+.15
      if(roof[column]>y){hidden[n]=1;continue}
      let r=0,g=0,b=0,dx=0,dy=0,dz=0
      for(let ray=0;ray<rayCount;ray++){
        let last=column,height=y
        const from=ray*steps
        for(let k=from;k<from+steps;k++){
          const h=y+climbs[k]
          if(h>highest&&h>=y)break
          const at=column+offsets[k],eaves=roof[at]
          if(h>eaves&&h>land[at]){last=at;height=h;continue}
          const [rx,ry,rz]=rays[ray]
          let light:number,pr:number,pg:number,pb:number
          if(eaves===open){
            light=sy*lit(at,land[at])*shade[at];pr=soil[0];pg=soil[1];pb=soil[2]
          }else if(height>eaves){
            light=sy*lit(at,eaves);pr=roofing[0];pg=roofing[1];pb=roofing[2]
          }else{
            // A stride can land behind the stamped edge. Face the ray there.
            let nx=outX[at],nz=outZ[at]
            if(!nx&&!nz){
              const across=Math.hypot(rx,rz)||1
              nx=-rx/across;nz=-rz/across
            }
            const facing=nx*sx+nz*sz,c=tint[at]
            light=facing>0?facing*lit(last,h)*facade:0
            pr=linear[c>>16&255];pg=linear[c>>8&255];pb=linear[c&255]
          }
          if(light>0){
            pr*=light;pg*=light;pb*=light
            r+=pr;g+=pg;b+=pb
            const weight=.2126*pr+.7152*pg+.0722*pb
            dx+=weight*rx;dy+=weight*ry;dz+=weight*rz
          }
          break
        }
      }
      colour.set([r/rayCount,g/rayCount,b/rayCount],n*3)
      toward.set([dx/rayCount,dy/rayCount,dz/rayCount],n*3)
    }
  }
  // Filtering near a wall reads probes inside it. Give them the mean of their
  // open neighbours, or the wall would darken along its whole foot.
  for(let l=0;l<layers;l++)for(let j=0;j<probes;j++)for(let i=0;i<probes;i++){
    const n=(l*probes+j)*probes+i
    if(!hidden[n])continue
    let found=0
    const mean=[0,0,0,0,0,0]
    for(let v=Math.max(0,j-1);v<=Math.min(probes-1,j+1);v++)for(let u=Math.max(0,i-1);u<=Math.min(probes-1,i+1);u++){
      const k=(l*probes+v)*probes+u
      if(hidden[k])continue
      found++
      for(let c=0;c<3;c++){mean[c]+=colour[3*k+c];mean[3+c]+=toward[3*k+c]}
    }
    if(found)for(let c=0;c<3;c++){colour[3*n+c]=mean[c]/found;toward[3*n+c]=mean[3+c]/found}
  }
  // Colour with the ground height in alpha, then direction, in one texture.
  const texels=new Uint16Array(count*8),half=DataUtils.toHalfFloat
  for(let n=0;n<count;n++){
    for(let c=0;c<3;c++){
      texels[4*n+c]=half(colour[3*n+c])
      texels[4*(count+n)+c]=half(toward[3*n+c])
    }
    texels[4*n+3]=half(grade[n%(probes*probes)])
  }
  return {x:x0,z:z0,base,texels}
}

export function bounceWindow(world:World,{x,z,sun}:BounceJob){
  const buildings=new Set<Building>(),crowns:Crown[]=[]
  const reach=pad*cell
  for(let j=Math.floor((z-reach)/size);j<=Math.floor((z+windowSide+reach)/size);j++)
    for(let i=Math.floor((x-reach)/size);i<=Math.floor((x+windowSide+reach)/size);i++){
      const page=world.cells.get(i*65536+j)
      if(!page)continue
      for(const b of page.walls)buildings.add(b)
      if(page.crowns)for(const crown of decodeCrowns(i,j,page.crowns))crowns.push(crown)
      if(page.woodland)for(const [a,c,h] of patches(i,j,page.woodland))crowns.push([a,c,h,6])
    }
  return traceBounce(x,z,sun,world.height,Array.from(buildings,b=>{
    const {levels,rise,tint}=buildingStyle(b)
    return {p:b.p,height:levels*rise,tint}
  }),crowns)
}
