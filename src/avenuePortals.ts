import {arch,curve,flower} from './april.ts'
import {condenser,opening,strip} from './fittings.ts'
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
export function clockFront(f:Face,cuts:Mouth[],top:number,lod:Lod){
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
        opening(f,u,floor,1.41,deck?2.34:1.87,i+j,!lod)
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
  const t=top+.11
  f.box(x,t,5.37,.49,.54,2.62,stone,true)
  f.box(x,t+.44,3.26,.31,.59,2.66,ochre,true)
  f.box(x,t+.69,2.85,2.4,.43,2.21,stone,true)
  for(const sign of [-1,1]){
    strip(f,x,t+3.72,x+sign*1.83,t+3.03,.65,.22,shade)
    strip(f,x+sign*1.41,t+1.21,x+sign*2.74,t+.47,.55,.18,cream)
    f.box(x+sign*5.91,t,.48,.58,.46,.94,stone,true)
    curve(f,x+sign*5.91,t+.82,.19,.42,.29,shade,0,2*Math.PI)
  }
  f.poly([x-1.7,t+3,.45],[x+1.7,t+3,.45],[x,t+3.69,.45],[x,t+3.69,.45],ochre)
  if(!lod){
    for(const s of [-1,1]){
      for(const u of [3.25,5.78,9.11,12.32]){
        const xx=x+u*s,level=t+(u>6?-.35:.45)
        f.box(xx,level,.36,.36,.316,.71,stone,true)
        curve(f,xx,level+.506,.146,.331,.279,ochre,0,Math.PI*2)
      }
      f.box(x+s*10.51,t+.014,8.49,.046,.15,.065,iron,true)
      for(let i=0;i<35;i++)f.panel(x+s*(6.57+i*.23),t-.32,.026,.372,.14,iron)
    }
  }
  const cy=t+1.93
  curve(f,x,cy,.51,.51,1.04,iron,0,2*Math.PI)
  curve(f,x,cy,1.02,.58,.13,cream,0,2*Math.PI)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    strip(f,x+.76*Math.cos(a),cy+.76*Math.sin(a),x+.94*Math.cos(a),cy+.94*Math.sin(a),.61,.074,cream)
  }
  strip(f,x,cy,x+.32,cy+.42,.66,.087,cream)
  strip(f,x,cy,x-.72,cy+.09,.66,.056,cream)
}

// The theatre photo shows two vaulted passages outside a taller central
// section. The upper wall and shopfronts share a single local baseline.
export function cinemaFront(f:Face,cuts:Mouth[],top:number,lod:Lod){
  const [left,right]=cuts,x=(left.x+right.x)/2,y=(left.ceiling+right.ceiling)/2-5.08
  const span=right.x-left.x-6.38
  f.box(x,top-.7,span,1.82,.13,2.76,stone,true)
  cornice(f,x,top+.84,span+.1,lod)
  cornice(f,x,y+10.89,span,lod)
  for(let i=-4;i<=4;i++){
    const u=x+i*span/9
    for(const j of [0,1,2,3]){
      const sill=y+5.25+j*3.41
      opening(f,u,sill,1.44,1.91,i+6+j,!lod)
      if(j>=2&&(i%3===0||j===3&&i%2===0))rail(f,u,sill,1.98,lod)
    }
    if(i<4){
      const v=u+span/18
      pilaster(f,v,y+11.51,top-y-10.78,.53,lod)
      flower(f,v,top-.71,.44,.35,lod)
    }
  }
  for(const s of [-1,1]){
    const bay=s<0?left:right
    for(let j=0;j<3;j++){
      const h=y+7.12+3.52*j
      f.box(bay.x,h-.19,4.95,3.3,.176,.22,0xceaf8b)
      f.pane(bay.x,h+.27,4.62,2.58,.21,3+j)
      for(let i=-3;i<=3;i++)f.box(bay.x+i*.61,h+.27,.062,2.58,.27,.074,cream)
    }
    f.box(bay.x,y+6.28,5.62,.23,.39,.44,cream)
    const u=x+s*7.31
    f.box(u,y-.5,9.31,3.66,.67,.79,0x46322c,true)
    for(let i=-3;i<=3;i++){
      const v=u+i*1.29
      f.pane(v,y+.64,1.18,2.12,.71,5+i)
      f.box(v-.611,y+.18,.076,2.71,.79,.15,ochre)
    }
    f.box(u,y+2.84,9.58,.31,1.16,1.21,0x6c3028,true)
    f.box(u,y+3.16,9.36,.18,.89,1.01,iron,true)
    if(!lod)for(let i=-5;i<=5;i++){
      const v=u+i*.8
      for(const k of [-1,1])strip(f,v-.4,y+.27+(k+1)*.33,v+.4,y+.27+(1-k)*.33,.85,.041,stone)
    }
  }
  for(let i=-1;i<=1;i++)arch(f,x+i*1.83,y+.19,1.54,2.68,i+6,lod)
  for(let i=-2;i<=2;i++)pilaster(f,x+i*1.84-.88,y+.14,7.93,.26,lod)
  f.box(x,y+3.67,5.14,1.12,.68,.73,iron)
  f.text('ДУМКА',x,y+3.74,.96,.705,cream,true)
}
