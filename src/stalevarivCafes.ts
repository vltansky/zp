import type {Face} from './masonry.ts'
import {displayGlass} from './shopGlass.ts'
import {shopDoor,type Frontage} from './storefronts.ts'

// The frontal photograph in docs/cafes.md sets the ratios, including the
// right stair and the five outlined panels. Depth and grade are estimates.
export function espressio(f:Face,shop:Frontage,y:number,index:number,near:boolean){
  const {center:x,width:w}=shop
  const left=x-w/2,right=x+w/2,door=shopDoor(shop),frame=0x37251f,cream=0xffebca
  const sill=y+.78,cap=y+2.46,split=door-.99
  f.box(x,y-.8,w,1.58,.4,.45,0x63524a)
  displayGlass(f,x,sill,w-.12,cap-sill,index,undefined,false,.39)
  for(const u of [left+.06,split,door+.76])f.box(u,sill,.098,cap-sill,.47,.14,frame)
  f.box(x,cap,w,.62,.97,.98,0x382826)
  f.box(x,cap+.61,w+.06,.053,1,.99,0xb8ada1)
  f.text(shop.name,right-1.64,cap+.13,.33,1.008,cream,true)
  f.box(door,y-.24,2.01,1.02,.78,.81,0x493d36)
  for(let i=0;i<6;i++){
    const d=1.02+i*.263,h=.78-.13*i,width=2.04+i*.07
    f.box(door,y-.27,width,h+.27,d,.29,0x594941)
    f.box(door,y+h-.036,width+.04,.036,d+.026,.31,0xb6aba1)
  }
  if(!near)return
  for(let i=1;i<5;i++)f.panel(left+(split-left)*i/5,sill,.036,cap-sill,.428,frame)
  f.panel((split+left)/2,sill+.34,split-left,.046,.46,frame)
  f.panel((split+left)/2,sill-.059,split-left,.059,.47,0xa79686)
  for(let i=1;i<7;i++)f.panel(left+i*w/7,y,.013,.69,.41,0x483932)
  f.box(door+.49,sill+.49,.03,.51,.49,.085,0xe1cbaa)
  const rail=right-.15
  for(let i=0;i<6;i++)f.box(rail,y+.76-.13*i,.035,.78,1.01+i*.263,.038,frame)
  for(const h of [1.25,1.54]){
    const a=y+h,b=a-.69
    f.poly([rail,a,.98],[rail,b,2.38],[rail,b+.04,2.38],[rail,a+.04,.98],frame)
    f.poly([rail,a+.04,.98],[rail,b+.04,2.38],[rail,b,2.38],[rail,a,.98],frame)
  }
  let at=left+.26
  for(const width of [.6,.96,1.59,1.82,2.59]){
    const lo=cap+.094,hi=cap+.525
    for(const h of [lo,hi])f.panel(at+width/2,h,width,.024,.985,cream)
    for(const u of [at,at+width])f.poly([u,lo,.985],[u+.024,lo,.985],[u+.118,hi,.985],[u+.094,hi,.985],cream)
    at+=width+.14
  }
  const cup=left+.61
  f.panel(cup,cap+.19,.26,.04,1.01,cream)
  f.poly([cup-.072,cap+.25,1.01],[cup+.072,cap+.25,1.01],[cup+.11,cap+.36,1.01],[cup-.11,cap+.36,1.01],cream)
  for(const s of [-1,1])f.panel(cup+s*.034,cap+.395,.019,.076,1.01,cream)
}

// The other two addresses have dated accounts but no measured elevations.
// Keep the room behind continuous glass, with separate bar and café finishes.
export function tavern(f:Face,shop:Frontage,y:number,index:number,near:boolean,pub:boolean){
  const {center:x,width:w,name}=shop,door=shopDoor(shop)
  const frame=pub?0x3b271b:0x392733,trim=pub?0xc39450:0xc68c66
  const start=door+.74,end=x+w/2-.1,span=end-start
  const fascia=pub?0x194734:0x50243b
  f.box(x,y-.75,w,3,.23,.28,frame)
  displayGlass(f,x,y+.19,w-.2,2.08,index)
  f.box(x,y+2.26,w,.53,.63,.59,fascia)
  f.text(name,x,y+2.33,.37,.65,0xffe5b2,true)
  f.box(x,y+2.79,w+.08,.06,.74,.76,frame)
  f.box((start+end)/2,y,span,.54,.36,.18,frame)
  for(const u of [door-.72,start,end])f.box(u,y,.119,2.26,.403,.15,frame)
  f.box(door,y-.35,1.7,.54,.81,.73,0x847870)
  for(let i=1;i<4;i++)f.box(start+i*span/4,y+.5,.068,1.76,.373,.09,frame)
  f.panel(x,y+1.84,w,.078,.414,frame)
  if(!near)return
  f.box(door+.51,y+.82,.04,.49,.4,.12,trim)
  for(const h of [2.285,2.742])f.panel(x,y+h,w-.08,.024,.655,trim)
  for(let i=0;i<4;i++){
    const u=start+(i+.5)*span/4
    f.panel(u,y+.1,span/4-.12,.335,.383,pub?0x725035:0x63374a)
    if(pub){
      f.panel(u,y+.5,.035,1.36,.381,frame)
      f.panel(u,y+1.21,span/4,.033,.381,frame)
      for(const s of [-1,1])f.panel(u+span*s/16,y+1.93,span/8-.04,.24,.317,i%2?0x986e31:0x37604c)
    }else{
      f.panel(u,y+1.95,span/4-.07,.29,.35,0x6c3045)
      for(let j=-3;j<=3;j++)f.panel(u+j*span/32,y+1.95,.021,.29,.357,0x432336)
      f.panel(u,y+1.48,.016,.36,.309,frame)
      f.poly([u-.145,y+1.36,.32],[u+.145,y+1.36,.32],[u+.07,y+1.51,.32],[u-.07,y+1.51,.32],0xffd58c)
    }
  }
}
