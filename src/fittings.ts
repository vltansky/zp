import {markDoor} from './doorways.ts'
import {porchRoof} from './porchRoof.ts'
import type {PorchForm} from './porchPlan.ts'
import {residentialEntryDetails} from './entryHardware.ts'
import {Face,hash} from './masonry.ts'
import {pick} from './buildingStyle.ts'
export {pick} from './buildingStyle.ts'

export function opening(f:Face,x:number,y:number,w:number,h:number,id:number,fine:boolean,kind:'window'|'landing'|'inset'='window'){
  const stone=hash(id)>.42?0xd9d3c4:0x8d8072
  if(kind==='landing')f.pane(x,y,w,h,.041,id%12)
  else f.roomWindow(x,y,w,h,.041,id%12,0xffffff,kind==='inset')
  if(!fine)return
  f.box(x,y-.046,w+.18,.082,.215,.23,stone)
  f.box(x-w/2-.03,y,.069,h,.115,.13,stone)
  f.box(x+w/2+.03,y,.069,h,.115,.13,stone)
  f.box(x,y+h,w+.14,.069,.13,.15,stone)
}
export function disc(f:Face,x:number,y:number,r:number,ink:number,d:number){
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8,b=(j+1)*Math.PI/8
    f.poly([x,y,d],[x+r*Math.cos(a),y+r*Math.sin(a),d],
      [x+r*Math.cos(b),y+r*Math.sin(b),d],[x,y,d],ink)
  }
}
export function strip(f:Face,x:number,y:number,x2:number,y2:number,d:number,width:number,tint:number){
  const scale=width*.5/(Math.hypot(x2-x,y2-y)||1)
  const a=(y2-y)*scale,b=(x-x2)*scale
  f.poly([x+a,y+b,d],[x2+a,y2+b,d],[x2-a,y2-b,d],[x-a,y-b,d],tint)
}
export function condenser(f:Face,x:number,y:number,close=false){
  f.box(x,y,.81,.59,.44,.42,0xc5c2b8)
  f.pane(x-.085,y+.015,.57,.57,.448,14)
  f.panel(x+.294,y+.38,.134,.054,.45,0x345678)
  f.box(x-.26,y-.067,.05,.069,.47,.5,0x545653)
  f.box(x+.265,y-.067,.05,.069,.47,.5,0x545653)
  if(close){
    for(const sign of [-1,1]){
      const side=x+sign*.412
      f.box(side,y+.027,.015,.537,.41,.31,0x4b4e50,true)
      for(let i=0;i<11;i++)f.box(side+sign*.011,y+.04+i*.046,.016,.019,.399,.292,0xb9b8ae,true)
    }
    f.box(x+.303,y+.192,.029,.193,.46,.027,0xc3bab1)
    f.box(x+.357,y+.113,.019,.291,.46,.027,0xb4ada4)
    f.box(x+.107,y-.35,.09,.12,.079,.09,0xe0dacc)
    let px=x+.31,py=y+.19
    for(let i=1;i<=17;i++){
      const angle=i/17*Math.PI*1.33
      const ex=x+.107+Math.cos(angle)*.222,ey=y+.19-Math.sin(angle*.72)*.48
      strip(f,px,py,ex,ey,.096,.027,0xe4dfd3)
      px=ex;py=ey
    }
  }
}
// Owners painted or re-clad their own balconies. Surveyed fronts keep theirs.
const flatPaint=[0xf1efe5,0xf1efe5,0xd9d3c3,0xb9b7ad,0x98968a,0xcecdbe,0x8ba5b4,0x86a088,0x7c5843,0x8a5d44]
export function balcony(f:Face,x:number,y:number,width:number,seed:number,detail:boolean,enclosed:boolean,painted=false){
  f.box(x,y-.12,width,.18,1.04,1.05,0x988a7c)
  const color=painted?pick(flatPaint,seed*7):enclosed?0xf1efe5:pick([0x6c766e,0x98968a,0xcecdbe,0xd7d1bd,0x888a8b],seed)
  if(!detail||hash(seed)>.47||enclosed){
    f.box(x,y,width-.06,.94,1,1.01,color)
    if(detail&&enclosed){
      // The projecting balcony has a solid end wall, a horizontal seam and a stained timber soffit.
      f.box(x,y-.166,width+.03,.063,1.052,1.06,0x74523e)
      for(const side of [-1,1]){
        f.box(x+side*(width/2-.033),y+.97,.069,.054,1.054,1.068,0x443d39)
        f.box(x+side*(width/2-.035),y+.088,.09,2.29,.079,.102,0xb9bbc0)
      }
      const w=(width-.05)/4
      for(let k=0;k<4;k++)f.pane(x+(k-1.5)*w,y+.901,w,1.52,1.018,k)
      for(const s of [-1,1])f.box(x+s*(width/2-.06),y+.91,.09,1.55,1,1.02,color,true)
      f.box(x,y+2.43,width+.1,.1,1.11,1.12,0x81746a)
    }
  }else{
    const n=Math.floor(width/.145)
    for(let i=0;i<=n;i++)f.box(x-width/2+width*i/n,y,.025,.98,.975,.025,0x353b3d,true)
    for(const s of [-1,1])f.box(x+s*width/2,y+.96,.055,.063,1,.99,0x393d41,true)
  }
  f.box(x,y+.96,width,.06,1.04,.13,0x4b4542,true)
}
export function entry(f:Face,x:number,y:number,w:number,seed:number,form:PorchForm|undefined,near:boolean,extra=0){
  markDoor(f,form?'stair':'door',x,y)
  const tint=form==='panel'||form==='recess'?0x658481:0x988e7d
  f.box(x,y-.54,w+.59,.67,.93,.98,form?0x6c6358:0x8f8983)
  f.box(x,y-.62,w+.8,.61,1.15,1.19,form?0x766d62:0x9c9389)
  f.box(x,y+.12,w+.4,2.34,.17+extra,.18+extra,tint)
  if(!form||!near)f.pane(x,y+.14,w,2.23,.19+extra,seed%2+12)
  if(form)porchRoof(f,x,y,form,seed,near)
  else f.box(x,y+2.48,w+.79,.13,1.25,1.29,0x706b61)
  if(!form)f.box(x+w*.56,y+1.31,.134,.252,.21+extra,.11,0x373932)
  if(form&&near)residentialEntryDetails(f,x,y,w,seed,form)
}
