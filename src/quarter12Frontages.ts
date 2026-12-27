import {virnyiInterior} from './virnyiInterior.ts'
import {cafeFor} from './cafes.ts'
import {floorAboveStairToe,riser,tread} from './entrances.ts'
import type {Face} from './masonry.ts'
import {metal17aStair as stair,virnyiWidth,virnyiScreen} from './quarter12.ts'
import type {Frontage} from './storefronts.ts'
import type {Elevation} from './types.ts'

export function metal17aFront(f:Face,bottom:number,top:number,grade:Elevation,lod:number,shops:readonly Frontage[]){
  const w=f.length,x=w*stair.center
  const floor=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,grade,stair)
  const wGlass=w-2.46,ribbon=floor+(top-floor)*.63,blue=0x244478
  const pub=shops.find(shop=>cafeFor(shop.source)?.id==='virnyi')
  const cut=pub&&lod<2?virnyiWidth:0
  f.panel((w-cut)/2,bottom,w-cut,top-bottom,0,0xc3bdad,f.batches.stucco,3,.8)
  if(cut)f.panel(w-cut/2,floor+2.12,cut,top-floor-2.12,0,0xc3bdad,f.batches.stucco,3,.8)
  const omit=cut?wGlass/6:0
  f.panel((w-omit)/2,floor+.055,wGlass-omit,top-floor-.61,.022,0x435a62)
  if(omit)f.panel(w-wGlass/12-1.23,floor+2.12,omit,top-floor-2.675,.022,0x435a62)
  const cols=6,bay=wGlass/cols,split=(top-floor-3.15)/4
  for(let i=0;i<cols;i++){
    const u=(w-wGlass)/2+(i+.5)*bay
    if(Math.abs(u-x)>1.22&&(!cut||i<5))f.pane(u,floor+.22,bay-.059,2.34,.044,i%12,0x91a5aa)
    for(let j=0;j<4;j++){
      f.pane(u,floor+2.73+j*split,bay-.059,split-.058,.046,(i+j+4)%12,0x91b3c0)
    }
  }
  f.box(w/2,ribbon,wGlass,.67,.068,.068,blue)
  f.box(w/2,floor+2.62,wGlass+.48,.22,.59,.62,0x264b7a,true)
  if(lod<2)f.text('O V A L',w*.52,ribbon+.02,.61,.083,0xf2efdf)
  if(pub){
    const u=w-virnyiWidth/2
    virnyi(f,grade(f.x+u*f.u-.45*f.v,f.z+u*f.v+.45*f.u),lod,pub.name)
  }
  f.box(x,floor+.052,2.45,2.42,.079,.112,0xb8b9ac,true)
  for(const side of [-1,1]){
    f.pane(x+side*.57,floor+.188,1.01,2.12,.088,6,0x9eb2b1)
    f.box(x+side*.18,floor+.84,.036,.24,.136,.062,0xb8b8b0,true)
    const end=side>0?w-virnyiWidth:.5,begin=x+side*(stair.width/2+.06)
    const length=Math.abs(end-begin),mid=(end+begin)/2,depth=stair.landing
    f.box(mid,floor-.37,length,.37,depth,depth,0x8c7770,true)
    for(const h of [.43,.81])f.box(mid,floor+h,length,.038,depth+.044,.041,0xb6b8b0,true)
    for(const position of [0,.5,1])f.box(begin+(end-begin)*position,floor,.042,.86,depth+.042,.045,0xb6b8b0,true)
  }
  for(let i=0;i<stair.count;i++){
    const depth=stair.landing+i*tread,h=floor-i*riser
    f.box(x,h-.19,stair.width,.19,depth,depth,0x786357,true)
    f.box(x,h-.037,stair.width+.036,.037,depth+.016,.09,0xb1907d,true)
  }
}

export function metal15aFront(f:Face,y:number,bottom:number,top:number,lod:number){
  const w=f.length,storey=(top-y)/2,x=w/2
  const header=top-.82
  f.panel(x,bottom,w,top-bottom,0,0xb5aea0,f.batches.brick,2.61,.73)
  f.box(x,bottom,w,.57,.05,.07,0x817366)
  f.box(x,header,w+.1,.83,.135,.18,0x883836,true)
  if(lod<2)f.text('АВТОШКОЛА «СТАРТ АВТО»',x,header+.065,.64,.16,0xeee5d5)
  f.panel(x,y+.23,w*.255,storey*.79,.056,0xa8a99b)
  f.panel(x,y+storey,w*.235,storey*.68,.07,0x677a71)
  for(const side of [-1,1]){
    const u=x+side*w*.31
    f.pane(u,y+.93,w*.193,storey*.45,.055,4)
    f.pane(u,header-.86,w*.184,.65,.055,8)
    f.panel(u,y+storey-.13,w*.238,storey*.79,.063,0xa19884)
    if(lod<2){
      f.text('VIBE',u,y+storey+.74,.57,.083,0x393b39)
      for(let i=-2;i<=2;i++)f.box(u+i*.26,y+.93,.022,storey*.45,.081,.049,0x6f7269)
    }
  }
  const cols=3
  for(let i=0;i<cols;i++)f.pane(x+(i-1)*w*.071,y+storey+.1,w*.062,storey*.57,.081,i+4,0x8e9d91)
}

// Wikimapia 5115994/96. The pub has a separate street-level threshold
// at the right end of OVAL, outside its raised landing.
function virnyi(f:Face,y:number,lod:number,name:string){
  const x=f.length-virnyiWidth/2,white=0xf2efdc,wine=0x602936,gold=0xf5cf81
  if(lod<2){
    const panel=(virnyiWidth-1.56)/2
    for(const s of [-1,1]){
      f.box(x+s*(.78+panel/2),y-.46,panel,3.24,.185,.21,0xd3d7cd,true)
      f.box(x+s*.735,y+.07,.09,2.16,.227,.4,white,true)
      f.box(x+s*.67,y+.07,.04,2.09,.17,.68,0x839492,true)
      for(const h of [.08,.58,2.09])f.box(x+s*.67,y+h,.064,.063,.18,.7,white,true)
    }
    f.box(x,y+2.16,1.56,.12,.227,.4,white,true)
    virnyiInterior(f,x,y+.07,lod)
  }else f.box(x,y-.46,virnyiWidth,3.24,.185,.21,0xd3d7cd)
  f.box(x,y-.23,virnyiWidth,.3,.51,.52,wine)
  if(lod===2)f.box(x,y+.07,1.56,2.16,.227,.12,white)
  if(lod===2)for(const s of [-1,1]){
    f.pane(x+s*.354,y+.2,.62,1.86,.243,5,0x839492)
    f.box(x+s*.354,y+.58,.67,.063,.274,.045,white)
  }
  f.box(x,y+2.19,virnyiWidth+.06,.65,.5,.52,white)
  f.panel(x,y+2.24,virnyiWidth,.112,.508,wine)
  if(lod<2){
    f.text(name,x,y+2.365,.35,.519,gold,true)
    f.text('ГАСТРОБАР',x,y+2.25,.085,.521,white)
    for(const s of [-1,1])for(const h of [.78,1.57])
      f.panel(x+s*1.46,y+h,1.37,.013,.19,0x9fa6a0)
    const sign=x-2.67
    f.box(sign,y+1.09,.94,1.08,.44,.45,wine,true)
    // Chef's white toque on the burgundy hanging panel.
    f.panel(sign,y+1.62,.28,.25,.452,white)
    for(const offset of [-.15,0,.15])f.panel(sign+offset,y+1.83,.17,offset?.13:.21,.458,white)
    f.text('КУХНЯ',sign,y+1.24,.142,.466,gold)
  }
  const edge=f.length-.09
  f.box(edge,y+.49,.074,1.95,virnyiScreen,virnyiScreen,white,true)
  for(const d of [.54,virnyiScreen/2,virnyiScreen])
    f.box(edge,y-.32,.073,2.91,d,.078,wine,true)
  for(const h of [.57,.74])f.box(edge,y+h,.098,.059,virnyiScreen,virnyiScreen,wine,true)
  if(lod===2)return
  for(const d of [1.13,2.35,3.57]){
    f.box(edge,y+.54,.093,1.86,d,.033,0xc4b490,true)
    const h=y+1.24
    f.box(edge,h,.11,.51,d-.285,.39,0xe2a441,true)
    f.box(edge,h+.51,.115,.072,d-.285,.39,white,true)
    f.box(edge,h-.42,.117,.055,d-.06,.85,wine,true)
  }
  for(const [h,r] of [[2.57,.21],[2.63,.32],[2.8,.21]])
    f.box(edge,y+h,r,r===.32?.17:.064,virnyiScreen-.04+r/2,r,white,true)
}
