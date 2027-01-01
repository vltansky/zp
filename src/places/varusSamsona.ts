import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

const navy=0x163563,frame=0x565d62,cream=0xe1d6bc,clay=0x9f5138

// Fit the sign to the street side of the parapet. No supports on the
// playable roof, and the existing ALLO and VARUS doors stay in charge.
export const place:Place={name:'varus-samsona',buildings:[[195056679,{
  facade({b,building:{p},top,bottom,lod,elevation}){
    if(p.length!==5)return false
    const sign=new Face(p[3],p[1],b),mid=sign.length/2
    for(const [x,width] of [[mid,17],[7,9],[sign.length-7,9]]){
      for(const t of [-.48,-.25,.25,.48])sign.panel(x+t*width,top-.16,.08,3.45,.92,frame)
      for(const y of [.45,1.82,3.12])sign.panel(x,top+y,width,.053,.96,frame)
      if(x===mid){
        sign.text('VARUS',x,top+1.9,2.46,1.01,navy)
        sign.text('СУПЕРМАРКЕТ',x,top+.58,1.21,1.01,navy)
      }else{
        sign.text('ТОРГОВЕЛЬНИЙ',x,top+2,1.1,1.01,navy)
        sign.text('ЦЕНТР',x,top+.73,1.1,1.01,navy)
      }
    }
    const g=elevation(...p[2])
    sign.box(mid,g+3.47,14,.24,3.65,3.75,clay,true)
    if(!lod)for(const t of [-6.9,-3.45,0,3.45,6.9])sign.box(mid+t,g+3.31,.087,.16,3.55,3.57,frame)
    // Continue the dark ground-floor glazing towards ALLO, stopping
    // short of the mapped storefronts at both ends of the run.
    const east=new Face(p[3],p[2],b),span=(east.length-11)/10
    for(let j=0;j<10;j++){
      const x=11+(j+.5)*span
      east.panel(x,g+.32,span-.065,2.64,.16,frame)
      east.pane(x,g+.42,span-.18,2.31,.185,5,0x40535b)
      if(!lod)east.panel(x,g+2.3,span-.17,.06,.2,0x9aa19c)
    }
    // The two corners have wraparound frames, yellow towards the park
    // and glazed at Sytova. Keep the original footprint and side access.
    for(const [a,c,left,right] of [[3,2,5,0],[2,1,0,6],[4,3,0,5],[1,0,6,0]]){
      const f=new Face(p[a],p[c],b),w=left||right,x=left?w/2:f.length-w/2
      const west=a===1||a===2
      f.box(x,bottom,w,top-bottom,.24,.25,frame)
      f.panel(x,g+.33,w-.17,top-g-.6,.27,west?0xe7b933:0x435867)
      for(const y of [1.2,3.1,4.88])f.panel(x,g+y,w,.09,.29,frame)
      if(lod<2)for(let i=-1;i<=1;i++)f.panel(x+i*w/4,g+.28,.078,top-g-.5,.3,frame)
      if(a===3)f.text('ЗООМАГАЗИН',x,top-.95,.74,.32,0xf1b3c6)
      if(a===4){
        const m=f.length-13
        f.box(m,bottom,15.9,top-bottom,.21,.22,cream)
        f.panel(m-2,bottom,2.4,top-bottom,.25,clay)
        f.panel(m-2,g+.4,1.7,top-g-1,.28,0x385068)
        f.panel(m+3,g+2.4,5.4,2.28,.26,0xffffff)
        f.text('EVA',m+3,g+2.62,1.72,.29,0x7fa234)
      }
    }
    return false
  }
}]]}
