import type {Elevation} from './types.ts'
import {lyceum79} from './quarter20.ts'
import {lyceum79Porch} from './lyceum79Facade.ts'
import {stairs,tread,riser} from './entrances.ts'
import {pediment,steps} from './facades.ts'
import type {Face} from './masonry.ts'

export function schoolDoor(f:Face,x:number,y:number,w:number,paint:number,leaves:number){
  f.box(x,y,w+.21,2.48,.093,.13,0x49463e)
  f.box(x,y+.04,w,.045,.25,.27,0x777468)
  const bay=w/leaves
  for(let i=0;i<leaves;i++){
    const u=x-w/2+bay*(i+.5)
    f.box(u,y+.08,bay-.018,2.31,.152,.073,paint)
    f.pane(u,y+.78,bay-.155,1.51,.158,4,0x79898c)
    f.panel(u,y+.77,.041,1.54,.168,paint)
    for(const h of [1.41,1.94])f.panel(u,y+h,bay-.12,.049,.171,paint)
    f.panel(u,y+.15,bay-.16,.55,.158,paint,f.batches.plain,1,.85)
    if(Math.abs(u-x)<=bay*.51)f.box(u+Math.sign(x-u)*(bay*.5-.087),y+.93,.028,.33,.225,.055,0x716b5e)
  }
}

// Reuse the same edge, centre and rise as the walking surface. Distant
// shells keep the opening and the landing when the fittings disappear.
export function schoolPorch(f:Face,id:number,edge:number,y:number,lod:number,grade:Elevation){
  const s=stairs.get(id)
  if(!s||s.edge!==edge)return
  if(id===lyceum79)return lyceum79Porch(f,grade,lod)
  const x=f.length*s.center,h=y+s.rise
  const teal=id===379096451,gable=id===273097791
  const paint=teal?0x5db8ba:0xebe9de
  const w=teal?4.14:gable?3.18:2.64
  steps(f,id,y,0x998f83)
  f.box(x,h,w,2.79,.084,.13,teal?0x69b6b4:gable?0xc6af92:0x9c9d98)
  for(const side of [-1,1])f.box(x+side*(w/2-.074),h,.146,2.78,.42,.45,paint)
  schoolDoor(f,x,h,w-.39,paint,teal?4:2)
  f.box(x,h+2.74,w+.46,.152,s.landing,s.landing+.04,teal?0x468789:0xa5a29b,true)
  f.box(x,h+2.89,w+.53,.06,s.landing+.045,s.landing+.12,gable?0xa44635:0x716b61,true)
  if(gable)pediment(f,x,h+2.75,w+.54,.49,s.landing+.02,0x993f33)
  if(!lod){
    if(teal){
      f.panel(x,h+2.76,w-.12,.34,s.landing+.051,0x943d32)
      f.text('ЛАСКАВО ПРОСИМО',x,h+2.78,.305,s.landing+.064,0xffefce)
    }else{
      f.box(x,h+2.47,.83,.264,.147,.076,0x335778)
      for(const k of [-1,0,1])f.panel(x,h+2.57+k*.046,.46,.012,.15,0xc6c4b6)
    }
    for(const side of [-1,1]){
      if(!teal&&!gable){
        const u=x+side*(s.width/2+.27)
        f.box(u,h-1.26,.54,2.04,s.landing,s.landing+.06,0xa3a39e,true)
        f.box(u,h+.78,.62,.075,s.landing+.045,s.landing+.102,0x80796e,true)
        for(let i=0;i<4;i++)f.panel(u,h+.26-i*.43,.54,.017,s.landing+.004,0x767572)
      }
      if(teal){
        const u=x+side*(s.width/2-.075),end=s.landing+tread*(s.count-1),lower=h-riser*(s.count-1)
        for(const j of [0,2,5])f.box(u,h-j*riser-.03,.042,.93,s.landing+tread*j,.043,paint,true)
        for(const offset of [.41,.87]){
          const a=h+offset,b=lower+offset
          f.box(u,a,.048,.041,s.landing,s.landing,paint,true)
          for(const k of [-.023,.023]){
            const at=u+k
            f.poly([at,a,s.landing],[at,b,end],[at,b+.044,end],[at,a+.044,s.landing],paint)
            f.poly([at,a+.044,s.landing],[at,b+.044,end],[at,b,end],[at,a,s.landing],paint)
          }
        }
      }
    }
  }
  return {x,half:w*.5}
}
