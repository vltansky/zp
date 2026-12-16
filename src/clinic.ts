import type {Face} from './masonry.ts'
import type {Elevation} from './types.ts'

const tuff=0x735447,deep=0x4c3934,frame=0x997462
export function clinicWall(f:Face,index:number,top:number,bottom:number,grade:Elevation,lod:number,bridge:boolean){
  const w=f.length,x=w/2,y=grade(f.x+x*f.u,f.z+x*f.v)
  if(!bridge)f.panel(x,bottom,w,top-bottom,0,tuff,f.batches.brick,2.1)
  const base=bridge?y+3.94:bottom
  if(lod!==2){
    for(let h=top-.63;h>base;h-=.51){
      f.panel(x,h,w,.024,.024,deep)
      if(!lod)for(let k=.33+((top-h)%1.02);k<w;k+=1.32)f.panel(k,h,.026,.49,.025,deep)
    }
  }
  f.box(x,top-.22,w+.09,.23,.33,.39,deep,true)
  if(!bridge)f.box(x,y-.72,w,1.14,.04,.12,deep)
  const round=index>=8&&index<=14
  for(const floor of bridge?[1]:[0,1]){
    const n=round?1:Math.max(1,Math.round(w/(bridge?3.5:4.13)))
    const sill=floor===1?top-(bridge?2.69:3.43):y+.81
    const h=floor===1?(bridge?1.43:2.31):2.14
    for(let i=0;i<n;i++){
      const u=(i+.5)*w/n,width=w/n-(round?.16:bridge?.31:.71)
      if(width<.64)continue
      const block=round&&floor===1&&index>=10&&index<=12
      f.panel(u,sill-.08,width+.15,h+.16,.052,deep)
      if(block){
        f.panel(u,sill,width,h,.071,0x9eb4b1)
        if(lod!==2){
          for(let j=1;j<9;j++)f.panel(u,sill+j*h/9,width,.024,.087,0x576866)
          for(let j=1;j<8;j++)f.panel(u-width/2+j*width/8,sill,.026,h,.089,0x556461)
        }
      }else{
        f.pane(u,sill,width,h,.072,(i+index+floor)%12)
        for(let j=1;j<4;j++)f.box(u-width/2+width*j/4,sill,.052,h,.11,.11,frame)
        f.box(u,sill+h*.72,width,.049,.12,.12,frame)
      }
      f.box(u,sill-.11,width+.22,.09,.18,.24,0x897871)
    }
  }
  if(!bridge&&w>6&&lod!==2){
    f.box(.37,y-.28,.126,top-y+.29,.194,.14,0x483d38)
    for(let i=1;i<7;i+=1.35)f.box(.37,y+i,.19,.064,.22,.18,0x817165)
  }
}
