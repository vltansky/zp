import {activeStudy} from './places/scenery/facadeVersion.ts'
import {archiveRestaurant} from './mcdonaldsArchive.ts'
import {Face,type Batches,type Vertex} from './masonry.ts'
import type {Point} from './types.ts'
import {displayGlass,type ShopBand} from './shopGlass.ts'
import {kinds} from './retail.ts'

const steel=0x303639,green=0x163c31,ceramic=0xf0ebe2,walnut=0x874831
const cafe=kinds.indexOf('cafe')

function arches(f:Face,x:number,y:number,size:number,d:number,lod:number,backing=green){
  const n=lod===2?8:16
  f.box(x,y,size*1.84,size*1.15,d,.12,backing)
  // Two nested ellipses preserve the taper of the strokes at the crown.
  for(const side of [-1,1]){
    const point=(i:number,inner:boolean):Vertex=>{
      const a=Math.PI*i/n
      return [x+size*(side*.36+(inner?.24:.434)*Math.cos(a)),y+size*(.105+(inner?.828:.948)*Math.sin(a)),d+.09]
    }
    for(let i=0;i<n;i++){
      const a=point(i,false),b=point(i+1,false)
      if(backing!==green){
        const edge=(j:number,inside:boolean):Vertex=>{
          const p=point(j,inside)
          return [x+(p[0]-x)*(inside?.961:1.037),p[1]-.032,d+.074]
        }
        f.poly(edge(i,false),edge(i+1,false),edge(i+1,true),edge(i,true),0x76551f)
      }
      f.poly(a,b,point(i+1,true),point(i,true),0xffc404)
      if(lod===0)f.poly(b,a,[a[0],a[1],d],[b[0],b[1],d],0xcd8809)
    }
  }
}

function fins(f:Face,x:number,y:number,width:number,lod:number){
  f.box(x,y,width,.64,.41,.24,0x613426)
  if(lod===2)return
  for(let i=0;i<5;i++)f.box(x,y+.13*i,width,.089,.51,.12,walnut)
}

function glazing(f:Face,x:number,y:number,w:number,h:number,lod:number,band?:ShopBand){
  displayGlass(f,x,y,w,h,cafe,band)
  if(lod===2)return
  for(const side of [-1,1])f.box(x+side*w/2,y,.075,h,.32,.14,steel)
  if(!lod){
    f.box(x,y+h-.49,w,.049,.307,.06,steel)
    f.box(x,y,w,.068,.33,.115,steel)
  }
}

function entrance(f:Face,x:number,y:number,lod:number){
  const w=3.8
  f.box(x,y+4.02,w,4.23,.49,.51,ceramic)
  arches(f,x,y+5.38,1.16,.602,lod)
  f.box(x,y+3.81,w+.32,.21,1.86,1.9,ceramic)
  f.box(x,y+3.745,w+.19,.066,1.78,1.8,steel)
  glazing(f,x,y,w-.15,3.74,lod)
  if(lod===2)return
  for(const s of [-1,1]){
    f.box(x+1.84*s,y,.21,3.8,.36,.24,steel)
    f.box(x+1.14*s,y,.106,2.47,.354,.22,steel)
    f.box(x+.032*s,y,.057,2.47,.354,.22,steel)
    if(!lod){
      f.box(x+.18*s,y+.87,.043,.63,.456,.049,ceramic)
      for(const h of [.89,1.45])f.box(x+.18*s,y+h,.043,.043,.447,.15,ceramic)
      f.box(x+s*1.12,y+3.72,.26,.028,1.35,.26,0xffedbb)
      f.panel(x+s*.6,y+.19,1.02,.105,.323,steel)
    }
  }
  f.box(x,y+2.45,2.38,.17,.388,.19,steel)
  f.box(x,y+2.96,w,.062,.326,.17,steel)
}

function diningRoom(f:Face,y:number,front:boolean,lod:number){
  const w=f.length,c=w/2
  const bays=front?2:9
  const width=front?c-1.9:w*.65
  for(const left of front?[0,c+1.9]:[0]){
    const step=width/bays
    for(let i=0;i<bays;i++){
      const x=left+(i+.5)*step
      const count=front?2:3,band:ShopBand=[i%count,count,step*count]
      glazing(f,x,y+.21,step,3.45,lod,band)
      glazing(f,x,y+4.31,step,3.25,lod,band)
    }
    fins(f,left+width/2,y+3.66,width,lod)
    fins(f,left+width/2,y+7.56,width,lod)
    f.box(left+width/2,y+3.57,width,.086,.74,.82,steel)
    if(!lod)for(let i=0;i<bays;i++)f.box(left+(i+.5)*step,y+3.535,.88,.035,.677,.045,0xffdb91)
  }
  if(front){
    entrance(f,c,y,lod)
    f.text('McCafe',2.3,y+3.643,.59,.529,ceramic,true)
    return
  }
  const end=(width+w)/2
  f.box(end,y,w-width,8.24,.31,.34,steel)
  f.box(width+2.52,y,5.04,8.24,.41,.44,ceramic)
  arches(f,width+2.52,y+4.84,1.9,.56,lod)
  f.box(width+2.52,y,2.4,2.62,.46,.08,steel)
  f.text("McDonald's",width*.5,y+3.553,.812,.541,0xffffff,true)
  if(lod<2){
    for(let u=w-.38;u>width+5.15;u-=.38)f.box(u,y,.24,8.19,.411,.115,walnut)
    for(let i=1;i<6;i++)f.panel(width+2.52,y+i*1.36,5.04,.017,.42,0xaaa59e)
  }
}

// Clockwise ring begins at the east corner by Metalurhiv. The short
// closing span faces Sobornyi and the first long span follows Metalurhiv.
export function mcdonalds(b:Batches,ring:Point[],y:number,bottom:number,lod:number,
  cap:(b:Batches,ring:Point[],top:number,tint:number)=>void){
  // Preserve the post-renovation study for comparisons without changing
  // the date of the other hand-built landmarks.
  if(activeStudy!=='mcd2019'){
    archiveRestaurant(b,ring,y,bottom,lod,cap,arches)
    return
  }
  const base=y-.33
  cap(b,ring,base+8.25,steel)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,c=w/2
    f.panel(c,bottom,w,base+8.25-bottom,0,steel)
    f.box(c,bottom,w,base+.21-bottom,.22,.25,0x514e49)
    const street=i===0||i===7
    f.box(c,base+8.24,w+(street?2.5:.8),.33,street?1.25:.4,street?1.66:.88,green,true)
    f.box(c,base+8.57,w+(street?2.5:.8),.095,street?1.25:.4,street?1.66:.88,steel,true)
    if(street)diningRoom(f,base,i===7,lod)
    else{
      f.panel(c,base+.2,w,8.04,.011,0x625a53,b.paint)
      if(i===6||i===1){
        fins(f,c,base+3.66,w,lod)
        fins(f,c,base+7.56,w,lod)
        arches(f,c,base+4.88,1.65,.27,lod)
        for(let j=0;j<4;j++)glazing(f,(j+.5)*w/4,base+.45,w/4,3.19,lod)
      }else if(i===4){
        f.box(c,base,2.5,2.76,.16,.18,steel)
        if(!lod)for(let j=0;j<12;j++)f.box(c,base+2.94+j*.084,2.5,.044,.21,.2,steel)
      }
    }
  }
}
