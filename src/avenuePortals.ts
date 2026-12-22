import type {Group} from 'three'
import {clockCrest} from './clockCrest.ts'
import {flower} from './april.ts'
import {condenser,opening} from './fittings.ts'
import type {Face} from './masonry.ts'
import type {Mouth} from './courtyardArch.ts'

type Lod=0|1|2
const cream=0xefdac0,ochre=0xb89173,shade=0x685041,iron=0x372e2c,stone=0xd6b797

function cornice(f:Face,x:number,y:number,w:number,lod:Lod){
  f.box(x,y,w,.34,.57,.68,ochre,true)
  f.box(x,y+.32,w+.45,.18,.83,.94,cream,true)
  f.box(x,y+.49,w+.52,.09,.9,1,shade,true)
  if(!lod)for(let t=.2;t<w;t+=.37)f.box(x-w/2+t,y-.16,.14,.19,.53,.59,stone,true)
}
function rail(f:Face,x:number,y:number,w:number,lod:Lod){
  f.box(x,y-.14,w+.21,.16,.81,.93,stone,true)
  f.box(x,y+.83,w,.065,.8,.07,iron,true)
  if(lod===2)return
  for(let i=0;i<=12;i++)f.box(x+w*(i/12-.5),y,.039,.86,.78,.04,iron)
  for(const s of [-1,1])f.box(x+s*w/2,y+.83,.07,.062,.79,.8,iron,true)
}
function pilaster(f:Face,x:number,y:number,h:number,w:number,lod:Lod){
  f.box(x,y,w,h,.31,.38,stone,true)
  f.box(x,y-.08,w+.16,.37,.4,.51,shade,true)
  f.box(x,y+h-.66,w+.23,.55,.42,.55,ochre,true)
  f.box(x,y+h-.14,w+.43,.16,.55,.65,cream,true)
  if(lod===2)return
  flower(f,x,y+h-.4,.46,.19,lod)
  for(const sign of [-1,1])f.box(x+sign*w*.36,y+.36,.054,h-1.06,.34,.05,cream)
}

// The 171 clock sits on the axis of a triple portal. Use the actual
// projected bay centres for the four piers, including the narrow side aisles.
export function clockFront(f:Face,cuts:Mouth[],top:number,lod:Lod,group:Group){
  const [left,central,right]=cuts,x=central.x,y=central.ceiling-6.94
  const w=12.7
  for(const [a,b] of [[left.x-left.half-.94,left.x-left.half],[left.x+left.half,x-central.half],
    [x+central.half,right.x-right.half],[right.x+right.half,right.x+right.half+.94]]){
    pilaster(f,(a+b)/2,y-.93,10.82,b-a,lod)
    f.box((a+b)/2,y-.84,b-a+.16,1.88,.46,.6,shade,true)
    f.box((a+b)/2,y+.99,b-a+.22,.11,.52,.66,cream,true)
  }
  for(const m of cuts){
    f.box(m.x,m.ceiling,m.half*2,.27,.29,.35,ochre,true)
    f.box(m.x,m.ceiling+.26,m.half*2,.12,.34,.41,cream,true)
  }
  for(const s of [-1,1]){
    const mid=x+s*10.59
    f.box(mid,top-.45,8.44,.22,.351,.39,shade,true)
    f.box(mid,y+9.96,8.51,.26,.263,.311,ochre,true)
    f.box(mid,y+10.18,8.57,.075,.344,.415,shade,true)
    for(let i=0;i<3;i++){
      const u=x+s*(7.51+i*2.91)
      for(let j=0;j<5;j++){
        const deck=i===1&&j!==0&&j!==3
        const floor=y+(deck?.31:.831)+j*3.52
        // The September storefronts occupy the bottom of the bays beside the piers.
        if(!i&&!j)opening(f,u,y+2.38,1.41,1.57,i+j,!lod)
        else opening(f,u,floor,1.41,deck?2.34:1.87,i+j,!lod)
        if(deck)rail(f,u,floor,2.11,lod)
        else if(!lod&&i===0&&(j===1||j===4))condenser(f,u+s*1.04,floor+.22,true)
      }
      if(!lod){
        f.box(u,top-.753,.207,.358,.305,.334,stone)
        f.box(u,top-.636,.378,.164,.312,.359,ochre)
      }
    }
  }
  // Four bays visible in the 2025 frontal view. The leftmost loggia
  // remains open above a single long band of enclosed balconies.
  for(let i=0;i<4;i++){
    const u=x+(i-1.5)*2.849
    opening(f,u,y+7.51,1.45,1.78,i+5,!lod)
    if(!lod&&i!==3)f.box(u+1.405,y+9.18,.325,.534,.377,.437,ochre,true)
    for(const h of [y+10.82,y+14.15]){
      if(i===0&&h>y+13){opening(f,u,h,1.53,2.27,3,!lod);rail(f,u,h,2.01,lod);continue}
      f.box(u,h-.22,2.83,2.76,.315,.39,h>y+13?0xbeaf9d:0xafa99c,true)
      f.pane(u,h+.34,2.53,1.87,.34,i+5)
      for(const s of [-1,1])f.box(u+s*.49,h+.31,.052,1.94,.37,.05,cream)
      if(!lod){
        f.box(u,h+.28,2.644,.07,.409,.128,shade,true)
        f.box(u,h+2.19,2.671,.08,.414,.166,stone,true)
      }
    }
  }
  cornice(f,x,y+9.95,w,lod)
  cornice(f,x,top-.44,w+.64,lod)
  clockCrest(group,f,x,top+.11,lod)
}
