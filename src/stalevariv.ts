import {groceryBay} from './places/entrances/stalevariv25.ts'
import type {Face} from './masonry.ts'
import type {Frontage} from './storefronts.ts'
import {interiors,type Interior} from './retail.ts'
import {displayGlass} from './shopGlass.ts'

// Display contents are illustrative. No business name is inferred from them.
const rooms=new Map<number,Interior>([
  [1328912591,'office'],[47497162,'bake'],
  [47497164,'clothes'],[194517341,'market'],[1297695760,'clothes'],
  [164367186,'market'],[312042987,'studio'],[47497171,'devices'],
  [47497172,'studio'],[47497173,'clothes']
])

// The undated units share one room across all panes. Frames and kick
// plates vary by bay, without importing a later tenant's branding.
export function streetDisplay(f:Face,front:Frontage,y:number,id:number,near:boolean){
  const hall=id===194517341
  const node='node' in front.source?front.source.node:undefined
  if(id===groceryBay.host&&node===groceryBay.node){
    const {width:w,depth:d,at:x}=groceryBay
    const frame=0xe5e0cd
    f.box(x,y-.67,w,3.31,d-.08,d,0x766455)
    f.box(x,y+2.38,w+.18,.39,d+.35,d+.39,0x44694b)
    f.box(x,y+2.76,w+.28,.064,d+.42,d+.47,0x82918c)
    const bay=(w-.2)/6
    for(let i=0;i<6;i++){
      const u=x+(i-2.5)*bay
      const door=i===1,bottom=door?.06:.46
      displayGlass(f,u,y+bottom,bay-.09,2.29-bottom,interiors.indexOf('market'),undefined,false,d)
      f.panel(u,y+bottom-.065,bay,.07,d+.015,frame)
      f.panel(u-bay/2,y,.081,2.36,d+.023,frame)
      if(door){
        f.panel(u,y,.066,2.34,d+.02,frame)
        if(near)for(const sign of [-1,1])f.box(u+sign*.14,y+.87,.049,.44,d+.114,.13,0xa4abb0)
      }else f.panel(u,y+1.94,bay,.057,d+.019,frame)
    }
    f.panel(x+3*bay,y,.081,2.36,d+.023,frame)
    return
  }
  const room=rooms.get(id)??'general'
  const index=interiors.indexOf(room)
  const {center:x,width:w}=front
  const frame=hall?0x204782:room==='market'?0xe2d7bb:room==='clothes'?0x5b3731:[0x493e35,0x365450,0xd7d6c9][id%3]
  const cap=hall?0x244c8a:room==='market'?0x557048:room==='devices'?0x244a68:room==='clothes'?0x904645:[0x704239,0x365450,0x50565d][id%3]
  const h=hall?2.75:2.29
  const door=hall?x:x-w/2+.816
  f.box(x,y-.65,w,h+.65,.22,.25,0x69665e)
  displayGlass(f,x,y+.16,w-.2,h-.19,index)
  f.box(x,y+h,w,hall?.89:.43,hall?1.12:.61,.46,cap)
  f.panel(x,y+h-.05,w,.05,hall?1.13:.62,0xd3cdc1)
  const post=(u:number)=>f.box(u,y+.13,.078,h-.13,.34,.085,frame)
  for(const side of [-1,1]){
    post(x+side*(w/2-.07))
    post(door+side*(hall?1:.66))
  }
  f.box(x,y+h-.41,w,.075,.34,.08,frame)
  f.box(x,y+.12,w,.12,.34,.08,frame)
  if(hall){
    post(x)
    for(const s of [-1,1]){
      f.box(x+s*1.08,y+.14,.16,h-.14,.46,.47,cap)
      f.panel(x+s*.5,y+1.25,.95,.107,.367,0xf5e4a8)
    }
    if(near){
      f.panel(x+.57,y+1.49,.51,.28,.37,0xefece0)
      for(let i=0;i<3;i++)f.panel(x+.57,y+1.55+i*.068,.36,.024,.39,cap)
    }
    f.box(x,y+h-.06,1.76,1.76,1.22,.15,0xdddcd2)
    f.panel(x,y+h,1.64,1.64,1.23,cap)
    // A basket marks groceries without assigning the later chain logo.
    f.panel(x,y+h+.41,1.07,.59,1.25,0xf0e8dd)
    f.panel(x,y+h+1.04,1.23,.1,1.25,0xf0e8dd)
    for(let i=-2;i<=2;i++)f.panel(x+i*.18,y+h+.53,.071,.36,1.27,cap)
    for(const s of [-1,1])f.panel(x+s*.33,y+h+1.16,.1,.22,1.25,0xf0e8dd)
    if(near)for(let i=1;i<w/.17;i++)f.panel(x-w/2+i*.17,y+h,.022,.89,1.13,0x183a69)
  }else{
    const panes=2+id%3,span=(w-1.56)/panes
    for(let i=1;i<panes;i++)post(x+w/2-.07-i*span)
    f.box(x+.72,y+.18,w-1.48,.3,.35,.11,frame)
  }
  const shades=!hall&&(room==='bake'||room==='market'||room==='clothes')
  if(shades){
    const stripes=room==='bake'?15:room==='clothes'?3:9,step=w/stripes
    for(let i=0;i<stripes;i++){
      const a=x-w/2+i*step,b=a+step
      const tint=i%2?0xf1dfb6:cap
      f.poly([a,y+2.14,1.29],[b,y+2.14,1.29],[b,y+2.58,.65],[a,y+2.58,.65],tint)
      f.panel((a+b)/2,y+2.03,step,.113,1.29,tint)
    }
  }
  if(!near)return
  if(!hall){
    const right=x+w/2
    f.panel(door,y+1.37,.39,.25,.36,0xe5d9c6)
    if(id===47497164){
      for(let k=0;k<3;k++){
        const u=right-.73-k*1.19
        f.panel(u,y+.67,.88,.94,.29,k===1?0xe5c897:0x9a302c)
        f.text(['ОБУВЬ','СУМКИ','ОДЕЖДА'][k],u,y+1,.21,.31,k===1?0x602821:0xfff3d8)
      }
    }else if(room==='devices'||room==='studio'){
      // Individual leaflets face pedestrians through the lower display.
      for(let j=0;j<3;j++){
        const u=right-.67-j*.85
        f.panel(u,y+.71,.54,.69,.281,[0xd5c599,0xcee1df,0xf2e1cc][j])
        f.panel(u,y+1.2,.45,.093,.293,cap)
        for(let k=0;k<4;k++)f.panel(u,y+.84+k*.071,.33,.02,.293,0x70685f)
      }
    }else if(room==='showroom'||room==='office'){
      for(let i=0;i<9;i++)f.box(right-.3-i*.37,y+1.58,.15,.31,.308,.033,frame)
    }
    if(!shades&&id%2===0){
      const drop=id%3===0?.72:.48
      f.box(x+.7,y+h-drop,w-1.63,drop,.32,.04,0xd7c9ad)
      for(let i=1;i<drop/.08;i++)f.panel(x+.7,y+h-i*.08,w-1.63,.012,.33,0x998b76)
    }
    for(const u of [right-.48,door-.32])f.box(u,y+h+.36,.32,.065,.72,.26,0x363637)
  }
  for(const side of [-1,1]){
    const u=door+side*(hall?.49:.31)
    f.panel(u,y+.19,hall?.91:.6,.32,.355,frame)
    f.box(door+side*.11,y+.96,.033,.35,.415,.075,0xd5d1c7)
  }
  for(let i=0;i<2;i++)f.box(door,y-.4,1.83+i*.3,.56-i*.09,.7+i*.29,.63+i*.29,0x918a7f)
}

// No residential balconies on the market hall. The 2021 view establishes
// the strip windows and blue portal, not a 2016 logo or exact dimensions.
export function stalevarivHall(f:Face,bottom:number,top:number,front:Frontage|undefined,y:number,lod:number){
  const w=f.length
  f.panel(w/2,bottom,w,top-bottom,0,0xc6c3b6)
  f.box(w/2,top-.3,w,.27,.25,.28,0x486159)
  f.panel(w/2,bottom,w,Math.max(.1,top-bottom-6.7),.04,0x726f67)
  if(w<10)return
  const n=Math.floor(w/3.15),span=w/n
  for(let i=0;i<n;i++){
    const x=(i+.5)*span
    f.panel(x,top-2.62,span-.28,1.83,.04,0x36434a)
    if(lod===0)f.panel(x,top-2.62,.055,1.83,.06,0xaaa99f)
    if(!front||Math.abs(x-front.center)<front.width/2+span/2)continue
    displayGlass(f,x,y+.55,span-.33,2.26,i%3===0?3:4)
    if(lod===0){
      f.box(x,y+.55,.056,2.27,.32,.07,0x494943)
      f.panel(x,y+2.32,span-.27,.06,.33,0x494943)
      if(i%2===0)f.panel(x,y+.55,span-.28,.57,.34,0x93928a)
    }
    f.panel(x,y+.51,span-.22,.1,.31,0x585d59)
    f.panel(x,y+2.81,span-.22,.37,.31,0x555954)
  }
  if(front)streetDisplay(f,front,y,194517341,lod===0)
}
