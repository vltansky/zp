import {pliatskySteps} from './avenueEvenPlan.ts'
import {strip} from './fittings.ts'
import type {Face} from './masonry.ts'
import {displayGlass} from './shopGlass.ts'

const boards=0x593b33,plinth=0x4c3637,frame=0xe5e4df,tile=0xaa6047

// Sobornyi 186, Tomato.ua exterior. Bay order and finishes are visible.
// Dimensions and lamp placement along the wall are estimated from perspective.
export function pliatskyBay(f:Face,x:number,w:number,base:number,grade:number,bay:number,near:boolean){
  const width=w-.48,door=bay===0
  const deck=grade+pliatskySteps.count*pliatskySteps.rise
  const glazing=door?deck:grade+.79
  const sign=base+3.25
  f.box(x,grade-.34,width,sign-grade+.34,.189,.23,plinth)
  const glass=door?1.43:width-.22
  const head=door?sign-.17:sign-.035
  for(const side of [-1,1])f.box(x+side*(glass/2+.025),glazing,.066,head-glazing,.307,.123,frame)
  f.box(x,head-.051,glass+.09,.061,.307,.123,frame)
  displayGlass(f,x,glazing+.047,glass,head-glazing-.091,7)
  f.box(x,glazing-.07,glass+.18,.064,door?.34:.434,.18,frame)
  if(door){
    const {half,landing,tread,rise,count}=pliatskySteps
    for(let i=0;i<count;i++){
      const step=grade+(count-i)*rise
      f.box(x,grade-.17,half*2+i*.088,step-grade+.17,landing+i*tread,landing+i*tread,tile)
      if(near)f.panel(x,step-.022,half*2+i*.088,.014,landing+i*tread+.005,0xc07b60)
    }
    f.box(x+.38,glazing+.047,.071,head-glazing-.091,.309,.063,frame)
    if(near)f.box(x+.25,deck+.9,.046,.31,.353,.052,frame)
  }
  const panelH=door?1.39:1.13
  f.box(x,sign,width,panelH,.346,.194,boards)
  const word=['ЛЬВІВСЬКІ ПЛЯЦКИ','ЛЬВІВСЬКІ','ПЛЯЦКИ'][bay]
  f.text(word,x,sign+(door?.68:.31),door?.24:.46,.373,0xfff4e5,true)
  if(door){
    f.box(x,sign+.29,1.82,.227,.377,.046,0x31444e)
    f.text('МІСЬКА ПЕКАРНЯ',x,sign+.353,.094,.382,0xf4e9d8)
  }
  if(near){
    for(let h=.17;h<panelH-.08;h+=.162)f.panel(x,sign+h,width-.04,.009,.348,0x46302b)
    const lamp=sign+panelH+.112
    strip(f,x-.49,lamp+.064,x+.22,lamp,.474,.031,0x343639)
    f.box(x+.22,lamp-.067,.13,.106,.48,.129,0x343639)
    f.lightStrip(x+.22,lamp-.057,.072,.031,.482,0xffe8c9)
  }
}
