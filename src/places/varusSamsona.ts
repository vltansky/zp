import {Face} from '../masonry.ts'
import {pavilion} from './scenery/samsonaPavilions.ts'
import type {BuildingHooks,Place} from './place.ts'

const navy=0x163563,frame=0x565d62,cream=0xe1d6bc,clay=0x9f5138

// Fit the sign to the street side of the parapet. No supports on the
// playable roof, and the existing ALLO and VARUS doors stay in charge.
const supermarket:BuildingHooks={
  facade({b,building:{p},top,bottom,lod,elevation}){
    if(p.length!==5)return false
    const sign=new Face(p[3],p[1],b),mid=sign.length/2
    for(const [x,width] of [[mid,17],[7,9],[sign.length-7,9]]){
      for(const t of [-.48,-.25,.25,.48])sign.panel(x+t*width,top-.16,.08,3.45,.92,frame)
      for(const y of [.45,1.82,3.12])sign.panel(x,top+y,width,.053,.96,frame)
      if(x===mid){
        sign.text('VARUS',x-2.48,top+1.9,2.66,1.01,navy)
        sign.text('0–24',x+4.5,top+1.94,2.05,1.01,navy)
        sign.text('СУПЕРМАРКЕТ',x,top+.58,1.21,1.01,navy)
      }else{
        sign.text('ТОРГОВЕЛЬНИЙ',x,top+2,1.1,1.01,navy)
        sign.text('ЦЕНТР',x,top+.73,1.1,1.01,navy)
      }
    }
    const g=elevation(...p[2])
    // Shallow arched fascia over the entrance. The columns stay clear of the crossing.
    sign.box(mid,g+3.47,14,.24,3.65,3.75,frame,true)
    const crown=(u:number)=>g+3.77+.57*(1-u*u)
    const panels=lod===2?4:10
    for(let j=0;j<panels;j++){
      const l=2*j/panels-1,r=2*(j+1)/panels-1
      const a=mid+l*7,c=mid+r*7
      sign.poly([a,g+3.58,3.69],[c,g+3.58,3.69],[c,crown(r),3.69],[a,crown(l),3.69],0xe2b449)
      sign.poly([a,crown(l),3.69],[c,crown(r),3.69],[c,crown(r),0],[a,crown(l),0],0xb49b60)
    }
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
    // The west sign tower has stacked framed panels, independent of the
    // yellow corner. Keep their large colour fields without guessing copy.
    const park=new Face(p[2],p[1],b),board=park.length-9.25
    park.box(board,g+3.3,6.3,top-g-3.16,.47,.5,frame)
    for(const [j,col] of [0x557399,0xc88f57,0x9baa66].entries()){
      const h=(top-g-3.28)/3
      park.panel(board,g+3.37+h*j,6.04,h-.1,.49,col)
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
      if(!west){
        f.panel(x,g+.46,w-.15,1.39,.33,0x3662a3)
        f.panel(x,g+1.88,w-.15,.76,.33,0xbcd1d8)
        f.panel(x,top-2.26,w-.15,2.02,.33,0x79964a)
        if(lod<2)for(let j=-2;j<=2;j++)f.panel(x+j*w/5,g+.39,.057,top-g-.49,.35,frame)
      }
      if(a===3)f.text('ЗООМАГАЗИН',x,top-1.46,.74,.38,0xffe0ee)
      if(a===4){
        const m=f.length-13
        f.box(m,bottom,15.9,top-bottom,.21,.22,cream)
        f.panel(m-2,bottom,2.4,top-bottom,.25,clay)
        f.panel(m-2,g+.4,1.7,top-g-1,.28,0x385068)
        f.box(m+3,top-3.18,6.25,2.91,.31,.1,frame)
        f.panel(m+3,top-3.08,6.05,2.71,.34,0xffffff)
        f.text('EVA',m+3,top-2.79,2.06,.37,0x7fa234)
        f.panel(m+3,g+1.37,5.84,1.25,.26,frame)
        for(let j=0;j<5;j++)f.pane(m+3+(j-2)*1.14,g+1.46,1.05,1.07,.29,4,0x617886)
        f.box(m-5.2,g+1.52,3.35,top-g-1.76,.31,.12,frame)
        f.panel(m-5.2,g+1.66,3.13,top-g-2,.33,0x58849c)
      }
    }
    return false
  }
}

export const place:Place={name:'varus-samsona',buildings:[
  [195056679,supermarket],
  [1116599278,pavilion(false)],
  [1116599279,pavilion(true)]
]}
