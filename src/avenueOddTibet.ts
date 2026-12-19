import type {Face} from './masonry.ts'
import {displayGlass} from './shopGlass.ts'
import {interiors} from './retail.ts'

const fascia=0x302b2a,granite=0x5c5955,white=0xf4eee4,brass=0xb08a53
const restaurant=interiors.indexOf('cafe')

export function avenueOddTibet(f:Face,x:number,y:number,w:number,lod:number){
  const left=x-w/2,glass=left+w*.324,span=w*.59,door=left+w*.702,mark=left+w*.893
  f.box(x,y-.21,w,3.43,.51,.18,fascia)
  f.box(x,y-.25,w,.42,.59,.19,granite)
  f.panel(glass,y+.23,span,2.2,.521,0x232827)
  displayGlass(f,glass,y+.27,span-.08,2.13,restaurant,undefined,false,.529)
  for(let i=0;i<=4;i++){
    f.box(glass+(i/4-.5)*span,y+.24,.045,2.2,.552,.08,0x504e49)
  }
  f.box(glass,y+.21,span,.073,.569,.09,0xaeaaa1)

  // The open landing and door are photo estimates. Keep the two short
  // risers against the established building edge and the canopy overhead.
  f.box(door,y-.15,w*.255,.25,.96,.5,granite)
  f.box(door,y-.08,w*.218,.27,.71,.28,0x77726b)
  f.panel(door,y+.19,w*.158,2.28,.522,0x161818)
  f.panel(door,y+.24,w*.131,2.16,.531,0x686765)
  if(lod===0)f.box(door+.31,y+1.24,.033,.26,.559,.06,white)
  f.box(door,y+2.73,w*.246,.068,1.08,.57,granite)
  for(const side of [-1,1]){
    const pin=door+side*w*.101
    f.poly([pin-.012,y+2.78,1.07],[pin+.012,y+2.78,1.07],[pin+.012,y+3.11,.54],[pin-.012,y+3.11,.54],white)
  }

  function markLine(ax:number,ay:number,bx:number,by:number,width:number,depth:number,color:number){
    const len=Math.hypot(bx-ax,by-ay),nx=(ay-by)*width/(2*len),ny=(bx-ax)*width/(2*len)
    f.poly([ax-nx,ay-ny,depth],[bx-nx,by-ny,depth],[bx+nx,by+ny,depth],[ax+nx,ay+ny,depth],color)
  }
  f.text('РЕСТОРАН',glass,y+2.69,.225,.55,white,true)
  f.text('ТИБЕТ',mark,y+2.02,.285,.55,white,true)
  for(const [a,b,h] of [[-.42,-.13,.21],[-.11,.18,.31],[.16,.37,.17]]){
    const mid=(a+b)/2
    markLine(mark+a,y+2.49,mark+mid,y+2.49+h,.04,.552,white)
    markLine(mark+mid,y+2.49+h,mark+b,y+2.49,.04,.552,white)
  }
  if(lod!==0)return
  // Suggest the photographed gold vine in broad strokes. The source image
  // and its pattern are kept outside the game.
  markLine(left+.08,y+.25,left+.28,y+2.72,.035,.548,brass)
  markLine(left+.28,y+2.72,glass+.4,y+3.11,.032,.55,brass)
  for(let i=0;i<18;i++){
    const u=left+.23+(glass-left+.2)*i/17
    const h=y+2.94+.13*Math.sin(i*1.6)
    const side=i%2?1:-1
    markLine(u,h,u+.13,h+side*.105,.03,.55,brass)
  }
}
