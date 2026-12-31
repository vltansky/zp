import {column,inward,rake} from '../classicalParts.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {hall,stair} from './entrances/shevchenkaHall.ts'
import {Face,type Vertex} from '../masonry.ts'
import {ridgedRoof} from '../roofline.ts'
import type {Place} from './place.ts'

const plaster=0xf0d39a,stone=0xf6eee0,tile=0x944239,base=0x654841
type Lod=0|1|2

function arch(f:Face,x:number,y:number,r:number,d:number,lod:Lod){
  const n=lod===2?6:14
  const at=(i:number,radius:number):Vertex=>[x+radius*Math.cos(i*Math.PI/n),y+radius*Math.sin(i*Math.PI/n),d]
  for(let i=0;i<n;i++){
    f.poly([x,y,d],at(i,r),at(i+1,r),[x,y,d],0x927b60)
    f.poly(at(i,r),at(i,r+.19),at(i+1,r+.19),at(i+1,r),stone)
  }
}

function porch(f:Face,y:number,lod:Lod){
  const w=f.length,m=w/2,eave=y+10.1,peak=y+15.1
  f.poly([0,eave,0],[w,eave,0],[m,peak,0],[m,peak,0],plaster)
  for(const [a,b,h,k] of [[-.25,m,eave,peak],[m,w+.25,peak,eave]]){
    rake(f,a,h,b,k,.36,.49,.6,stone)
    rake(f,a,h+.36,b,k+.36,.12,.54,9,tile)
    f.poly([b,k,-8.46],[a,h,-8.46],[m,eave,-8.46],[m,eave,-8.46],plaster)
  }
  f.panel(m,y+.25,8,9.86,.018,0x927b60)
  arch(f,m,eave,2.48,.03,lod)
  const side=(w-8)/2
  for(const s of [-1,1]){
    const x=m+s*(w-side)/2,p=m+s*3.1
    f.box(x,y+.28,side,9.8,.48,.5,plaster)
    f.box(x-s*.72,eave-.33,side+1.44,.48,.79,.81,stone)
    column(f.batches,inward(f,p,.69),y+.32,eave-.61,.46,lod===2?6:12,stone)
    for(const h of [y+.32,eave-.62])f.box(p,h,1.27,.32,1.32,1.31,stone)
    if(lod===2)continue
    // Pale relief panels on the two pylons. The figures are indistinct.
    f.box(x,y+3.34,2.68,3.94,.59,.13,stone)
    f.panel(x,y+3.55,2.31,3.54,.6,0xdecfb6)
    rake(f,x-1.5,y+7.29,x,y+8.1,.22,.81,.38,stone)
    rake(f,x,y+8.1,x+1.5,y+7.29,.22,.81,.38,stone)
    f.pane(m+s*1.98,y+5.62,.62,2.7,.047,2)
  }
  for(let i=0;i<stair.count;i++){
    const d=stair.landing+i*tread
    f.box(m,y+.32-i*riser-1,stair.width,1,d,i?tread:d,base)
  }
  f.box(m,y+.32,2.83,3.3,.1,.12,stone)
  f.panel(m,y+.33,2.32,2.99,.12,0x613627)
  f.panel(m,y+.34,.056,2.98,.14,base)
  f.pane(m,y+5,1.95,3.32,.05,3)
  f.box(m,y+4.72,3.96,.3,1.42,1.45,stone)
  if(lod!==2){
    for(let i=-7;i<=7;i++)f.box(m+i*.264,y+5,.044,.91,1.39,.05,base)
    f.box(m,y+5.91,3.93,.07,1.4,.07,base)
  }
}

export const place:Place={name:'shevchenka-hall',buildings:[[hall,{
  shell:({b,ring,bottom,elevation,lod,cap})=>{
    const mid=new Face(ring[1],ring[2],b)
    const [x,z]=inward(mid,mid.length/2,0)
    const y=floorAboveStairToe(x,z,mid.u,mid.v,elevation,stair)-.32,eave=y+10.1
    cap(b,ring,eave,tile)
    // One continuous front wing, with the portico projecting towards Chervona.
    ridgedRoof(new Face(ring[15],ring[4],b),eave,14.2,eave+2.35,5,tile)
    for(let i=0;i<ring.length;i++){
      const f=new Face(ring[i],ring[(i+1)%ring.length],b),w=f.length
      f.panel(w/2,bottom,w,eave-bottom,0,plaster,b.paint)
      f.panel(w/2,bottom,w,y+.35-bottom,.016,base)
      if(i===1){porch(f,y,lod);continue}
      f.box(w/2,eave-.29,w+.35,.34,.28,.31,stone)
      if(i===3){
        for(let j=0;j<3;j++){
          const x=w*(j+.5)/3
          f.panel(x,y+.32,4,1.76,.025,0x927b60)
          arch(f,x,y+2.08,2,.025,lod)
          if(j!==1)f.panel(x,y+.34,1.44,2.76,.06,0x533328)
        }
      }else if(i!==0&&i!==2&&w>4.5){
        const count=Math.max(1,Math.floor(w/4.6))
        for(let j=0;j<count;j++)for(const h of [1.96,6.14]){
          const x=w*(j+.5)/count
          if(lod!==2)f.panel(x,y+h-.1,2.41,2.81,.016,stone)
          f.pane(x,y+h,2.17,2.61,.033,(i+j)%12)
        }
      }
    }
    return true
  }
}]]}
