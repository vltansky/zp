import {shopMark,type Mark} from './chains.ts'
import {commercialWall} from './centrePlan.ts'
import type {Face} from './masonry.ts'
import type {Building,Elevation} from './types.ts'
import {shopDoor,type Frontage} from './storefronts.ts'
import {stairs} from './entrances.ts'
import {steps,storefront} from './facades.ts'
import {displayGlass} from './shopGlass.ts'
import {retailStyle} from './retail.ts'

const silver=0xbfc3c1,steel=0x43474b,white=0xf2f1e9,red=0xd92922,gold=0xe9cd87
const dark=0x27262a,blue=0x43647f,brown=0x502d25

const logos=new Map<string,Mark>([
  ['EVA','eva'],['СІЛЬПО','silpo'],
  ['БУДИНОК ІГРАШОК','toys'],['COMFY','comfy'],['JYSK','jysk'],['АШАН','auchan'],
  ['COLINS','colins'],['VARUS','varus']
])

function letters(f:Face,label:string,x:number,y:number,w:number,h:number,d:number,color:number){
  const mark=logos.get(label.toUpperCase())
  if(mark)return shopMark(f,mark,x,y,w,h,d+.04)
  const size=Math.min(h,w/(label.length*.56))
  f.text(label,x,y+(h-size)/2,size,d+.017,0x222024)
  f.text(label,x-.035,y+(h-size)/2+.065,size,d+.04,color,true)
}

function curtain(f:Face,x:number,y:number,w:number,h:number,d:number,n:number,lod:number,tint=blue){
  f.panel(x,y,w,h,d-.02,steel)
  const span=w/n
  for(let i=0;i<n;i++){
    const c=x-w/2+(i+.5)*span
    f.pane(c,y,span-.045,h,d,4+i%4,tint)
    if(lod<2)f.box(c-span/2,y,.055,h,d+.05,.09,steel)
  }
  if(!lod)for(let j=2.1;j<h;j+=2.1)f.panel(x,y+j,w,.044,d+.065,steel)
}

function poster(f:Face,x:number,y:number,w:number,h:number,bg:number,ink:number,label:string,lod:number){
  f.box(x,y,w,h,.76,.67,steel)
  f.panel(x,y+.08,w-.16,h-.16,.78,bg)
  letters(f,label,x,y,w*.91,h,.8,ink)
  if(!lod)f.box(x,y+h,w+.12,.08,.93,.86,silver)
}

function amstor(f:Face,y:number,top:number,lod:number){
  const w=f.length,wing=w*.241,span=w-wing
  const x=wing+span/2
  f.box(wing/2,y-2,wing,top-y+2,.4,.48,0x9fa5a9)
  if(lod<2){
    for(let i=1;i<16;i++)f.panel(wing*i/16,y-2,.028,top-y+2,.412,0x515960)
    for(let k=1;k<8;k++)f.panel(wing/2,top-k*1.68,wing,.031,.414,0x565d61)
  }
  for(let i=0;i<4;i++)f.pane(wing*.37,y+1.1+i*2.43,1.04,1.08,.43,5,0x687b82)
  f.box(wing/2,top-.14,wing+.3,.18,.59,.79,silver)
  for(let i=0;i<6;i++){
    const support=wing*.5+(i-2.5)*Math.min(wing*.16,1.98)
    f.box(support,top,.075,2.32,.12,.15,steel)
    if(!lod)f.poly([support,top,-1.6],[support,top,-1.47],[support,top+2,.08],[support,top+2,-.05],steel)
  }
  // Bare metal wall below the red rooftop letters in August 2016.
  letters(f,'АМСТОР',wing/2,top+.17,wing*.9,2.73,.24,0xb32726)
  curtain(f,x,y+.14,span,top-y-.25,.18,27,lod,0x64767a)
  const bay=span/9
  f.box(x,top-.29,span+.7,.24,4.3,.26,white)
  f.box(x,top-.44,span,.16,1.04,1.1,steel)
  for(let i=0;i<=9;i++){
    const a=wing+i*bay
    f.box(a,y-1,.21,top-y+.87,.67,.31,white)
    f.box(a,top-.39,.19,.24,4.37,4.45,white)
    if(lod<2&&i<9)for(let k=1;k<4;k++)f.box(a+k*bay/4,top-.22,.085,.095,4.21,4.27,silver)
  }
  if(lod<2)for(let j=1;j<5;j++)f.box(x,top-.21,span,.08,1+j*.62,.08,silver)
  f.box(x,y+3.22,span,.26,.56,.42,steel)
  if(lod<2)for(const i of [0,1,2,5,6,7,8]){
    const c=wing+(i+.5)*bay
    f.panel(c,y+.18,bay-.2,2.72,.22,[0x446279,0x7f4144,0x33573b][i%3])
    for(let j=1;j<4;j++)f.panel(c+(j-2)*bay/4,y+.18,.065,2.72,.23,steel)
    f.panel(c,y+2.46,bay-.2,.09,.235,silver)
  }
  const shops:[string,number,number,number][]=[
    ['Будинок іграшок',1.25,2.28,0xee4240],['EVA',3.25,1.05,0xf77921],
    ['Сільпо',4.61,1.76,0xff6724],['COMFY',6.51,1.89,0x83d315],['UA',8.26,1.18,0x7ec929]]
  for(const [name,i,width,c] of shops)
    letters(f,name,wing+bay*i,top-3.34,bay*width,2.57,.79,c)
  poster(f,wing+bay*6.6,y+3.65,bay*1.82,2.35,0x143c8a,white,'JYSK',lod)
  poster(f,wing+bay*4.83,y+3.65,bay*1.57,1.85,0x902345,white,'PIZZA',lod)
  poster(f,wing+bay*3.25,y+3.65,bay*1.45,1.85,0x222328,white,'SERVICE',lod)
}

function cityMall(f:Face,y:number,top:number,lod:number,front:boolean){
  const w=f.length,zone=front?Math.min(64,w):w
  if(!front){
    f.panel(w/2,y+3.7,w,top-y-3.7,.11,0x3b3b39)
    for(let i=0;i<w;i+=lod===2?6:1.7)f.box(i,y+3.7,.12,top-y-3.7,.53,.47,silver)
    for(const [i,s] of ['COLINS','COMFY','СВІТ','БУДИНОК ІГРАШОК'].entries())
      letters(f,s,w-12-i*17,y+5,15,2.18,.63,i===1?0xfa7026:white)
    return
  }
  f.box(zone/2,top+1.02,zone,1,5.1,1.84,0xdfdcd4,true)
  for(let x=0;x<=zone;x+=8)f.box(x,top-.12,.36,.45,4.2,4.5,silver)
  for(const x of [0,zone-.5]){
    f.poly([x,y+3,.53],[x+.6,y+3,.53],[x+.6,top+2,5.12],[x,top+2,5.12],silver)
    f.poly([x,y+3,0],[x,y+3,.53],[x,top+2,5.12],[x,top,0],steel)
  }
  letters(f,'CITY MALL',10.6,top-3.65,15.6,3.1,.57,red)
  for(let i=0;i<3;i++)poster(f,3.2+i*5.9,y+.34,5.48,3.65,[0x00635f,white,0x364255][i],i===1?red:white,['STYLE','SALE','SPORT'][i],lod)
  for(let i=0;i<7;i++)for(let j=0;j<3;j++)
    f.box(36+i*3.8,top-2.2*(j+1),3.76,2.17,.28,.31,[0xffb409,0xe6e2da,0x858887][(i*2+j)%3])
  for(let i=0;i<2;i++)poster(f,23+i*9,top-4.12,8.72,3.93,0x303238,silver,i?'КІНО':'РЕКЛАМА',lod)
  curtain(f,43.4,y+.09,16.6,3.24,.14,12,lod,0x596771)
  f.box(43.4,y+3.36,18,.62,3.1,3.15,0x433f39,true)
  for(const x of [36,51])f.box(x,y-1,2,5.85,.52,.56,0xffbb12)
  letters(f,'АШАН',84,top+.18,21,4,.4,red)
}

// The silver fascia wraps round the south corner. The service end has
// four narrow window strips above the display glass (docs/places/aurora.md).
function auroraCorner(f:Face,y:number,top:number,lod:number){
  const w=f.length,wrap=w*.44,x=w-wrap/2
  f.panel(w/2,y+4,w,top-y-4,.05,0xcccac3)
  curtain(f,w/2,y+.06,w,3.9,.16,Math.ceil(w/2),lod,0x414b55)
  for(let i=1;i<5;i++)f.panel(w*.25,y+4.28*i,w*.34,.68,.12,0x394650)
  f.box(x,top-4.36,wrap,.42,1.53,1.57,steel)
  f.panel(x,top-3.94,wrap,3.84,.36,silver)
  const h=(top-y-11.6)*.5
  f.panel(x,y+5.1,wrap*.78,2*h+.3,.38,steel)
  // The paired frames are visible in the reference. The original artwork
  // is unknown, so continue the same generic cinema and sports panels.
  poster(f,x,y+5.2,wrap*.76,h,0x324351,white,'КІНО',lod)
  poster(f,x,y+5.3+h,wrap*.76,h,0x803b35,white,'СПОРТ',lod)
}

function aurora(f:Face,y:number,top:number,lod:number,left:boolean){
  const w=f.length
  f.box(w/2,y+4,w,top-y-4,.19,.26,left?0xc4c4bf:dark)
  curtain(f,w/2,y+.06,w,3.89,.16,Math.ceil(w/2),lod,0x414b55)
  if(left){
    f.box(w/2,top-4.36,w,.42,1.53,1.57,steel)
    f.panel(w/2,top-3.94,w,3.84,.36,silver)
    letters(f,'VARUS',w*.42,top-3.22,14,2.53,.42,white)
    f.panel(w/2,top-5.86,w,1.5,.35,0x394650)
    f.box(w/2,y+3.92,w,.28,.64,.68,steel)
    f.panel(w*.32,y+5,w*.4,10.7,.4,steel)
    for(let i=0;i<3;i++){
      const m=w*.32,a=y+5.13+i*3.52
      f.panel(m,a,w*.386,3.39,.43,[0x182531,0x263b4c,0x90312b][i])
      if(!lod){
        f.panel(m-w*.08,a+.56,w*.156,1.86,.45,[0x77776c,0x324358,0x913d36][i])
        f.panel(m+w*.08,a+.56,w*.156,1.86,.45,[0x65605a,0x36495e,0x80403d][i])
      }
    }
    // The single-line toy sign on the 2016 panel differs from the stacked shop logo.
    const x=w*.75
    f.panel(x,y+5.67,w*.37,1.64,.36,0xc11f49)
    f.text('БУДИНОК ІГРАШОК',x,y+5.82,Math.min(1.31,w*.36/(15*.56)),.4,white,true)
    letters(f,'СПОРТ',x,y+9.3,w*.38,1.75,.36,0x913630)
    letters(f,'МУЛЬТИПЛЕКС',x,y+12.82,w*.38,1.75,.36,0xb51e28)
    return
  }
  curtain(f,w/2,y+12,w,top-y-12,.28,Math.round(w/1.8),lod,0x6793ba)
  for(let i=0;i<4;i++)f.box(w/2,y+4.51+i*.84,w,.095,.4,.24,gold)
  letters(f,'АВРОРА',w*.702,y+8.62,17,3,.43,gold)
  letters(f,'ТОРГОВО-РОЗВАЖАЛЬНИЙ ЦЕНТР',w*.703,y+7.62,18,.78,.42,gold)
  const x=w*.253
  f.box(x,y+4,16,12.7,.72,.76,silver)
  curtain(f,x,y+4.12,14.7,11.96,.76,8,lod,0x4e647b)
  f.box(x,y+4.12,11.4,9.35,2.64,2.29,dark,true)
  for(let i=0;i<4;i++)f.box(x,y+8.8+i*.98,11.43,.11,2.67,2.4,gold)
  f.box(x,y+13.49,11.52,.35,2.74,2.49,steel)
}

function pyramid(f:Face,y:number,top:number,lod:number,front:boolean){
  const w=f.length,n=front?4:Math.max(1,Math.round(w/4.08)),bay=(w-1.3)/n
  for(const x of [.15,w-.15])f.box(x,y-1,.28,top-y+1.12,.33,.41,brown)
  for(let i=0;i<n;i++){
    const x=.65+bay*(i+.5)
    for(const base of [y+.52,y+4.48]){
      if(front&&base<y+2&&i===2)continue
      curtain(f,x,base,bay-.58,2.82,.12,3,lod,0x5f6265)
      f.box(x,base+2.81,bay-.21,.17,.33,.35,brown)
      for(const s of [-1,1])f.panel(x+s*(bay/2-.21),base-.23,.16,3.08,.29,brown)
    }
  }
  if(!front)return
  poster(f,2.5,y+.49,3.2,2.73,white,red,'ТОМАС',lod)
  poster(f,2.36,y+4.49,3.48,3.09,0x292633,gold,'SEZON',lod)
  poster(f,6.24,y+4.49,3.2,3.09,white,red,'ВЗУТТЯ',lod)
  poster(f,10.83,y+6.28,3.94,1.11,brown,0xffd12d,'ОПТИКА',lod)
  poster(f,14.59,y+4.49,3.86,2.89,white,0x75b63e,'EVA',lod)
  const x=w*.66
  f.box(x,y+3.04,6.45,.92,2.53,2.62,brown,true)
  letters(f,'PYRAMIDA',x,y+3.13,5.2,.74,2.55,0xffcb15)
  for(const s of [-1,1])f.box(x+s*2.93,y-.12,.19,3.18,.63,.69,brown)
}

function supermarketGlass(f:Face,y:number,top:number,lod:number){
  const w=f.length
  curtain(f,w/2,y+.09,w,2.88,.13,Math.ceil(w/1.29),lod,0x4a555b)
  curtain(f,w/2,y+3.04,w,top-y-3.18,.17,Math.ceil(w/1.98),lod,0x677477)
}

// The ring runs from edge 17 towards 12. Keep the glass courses level
// across all six chords even where the ground slopes towards the west.
function panorama(f:Face,edge:number,y:number,level:number,top:number,lod:number){
  const w=f.length,m=w/2
  if(edge>=12&&edge<=17){
    const sill=level+4.12
    curtain(f,m,y-.14,w,sill-y-.72,.1,Math.ceil(w/1.5),lod,0x314452)
    curtain(f,m,sill,w,top-sill-.09,.14,Math.ceil(w/2.1),lod,0x64889c)
    f.box(m,sill-1,w+.21,1,.48,.49,0x575862)
    f.box(m,sill-.08,w+.3,.1,.61,.66,steel)
    f.box(m,top-.1,w+.08,.1,.21,.25,steel)
    const word=edge===14?'PA':edge===13?'NORA':edge===12?'MA':''
    if(word){
      const x=edge===14?w-.59:edge===12?.59:m
      letters(f,word,x,sill-1.02,w,1.04,.5,0x4cdfff)
    }
  }else if(w>3){
    f.box(m,level+2.94,w,.36,.39,.42,steel)
    curtain(f,m,y+.08,w,level-y+2.81,.12,Math.ceil(w/1.56),lod,0x324251)
    for(const x of [.34,w-.34])f.panel(x,level+3.29,.31,top-level-3.3,.06,0xb0abb1)
  }
}

function exhibition(f:Face,y:number,top:number,lod:number){
  const w=f.length,m=w/2,h=top-y-2.73
  curtain(f,m,y+.09,w*.6,h,.13,Math.ceil(w*.6/1.6),lod,0x353a40)
  for(const x of [w*.1,w*.9]){
    curtain(f,x,y+.15,w*.154,2.84,.13,7,lod,0x363733)
    curtain(f,x,y+4.48,w*.145,.92,.13,6,lod,0x272b30)
  }
  f.box(m,top-.28,w,.21,.92,1,white)
  f.box(m,y+3.24,13.5,.21,2.14,2.2,steel)
  letters(f,'КОЗАК-ПАЛАЦ',m,y+3.56,12,1.28,.23,white)
}

export function shoppingCentre(f:Face,b:Building,mean:number,top:number,bottom:number,lod:number,elevation:Elevation,shops:Frontage[],edge:number){
  const w=f.length,m=w/2,main=shops.find(s=>'id' in s.source&&s.source.id===b.id)
  const grade=(x:number)=>elevation(f.x+f.u*x,f.z+f.v*x)
  const y=grade(main?.center??m)
  const expo=b.id===235295090
  const tower=b.id===768655275
  const wall=tower?0xddd9d7:expo?0xd6be93:b.id===785827982?0xdcb288:b.id===199519495?0xede9e2:b.id===300598215?0x878b92:0x9ca2a4
  f.panel(m,bottom,w,top-bottom,0,wall)
  f.box(m,top-.13,w,.16,.24,.31,steel)
  if(lod<2){
    const count=Math.round(w/(b.id===112577418?.44:1.64))
    for(let i=1;i<count;i++)f.panel(i*w/count,bottom,.018,top-bottom,.012,0x777576)
    if(b.id!==785827982)for(let k=top-1.74;k>bottom;k-=1.74)f.panel(m,k,w,.021,.022,0x727473)
  }
  const landing=stairs.get(b.id)
  if(tower&&landing){
    if(edge===landing.edge+1)steps(f,b.id,mean,0x8d8686)
    panorama(f,edge,y,mean+landing.rise,top,lod)
  }
  if(expo&&edge===2)exhibition(f,y,top,lod)
  // Use the existing tenant positions for the lower level. Narrow curved
  // segments share a continuous upper ribbon instead of individual balconies.
  if(commercialWall(b)){
    const h=Math.min(2.32,top-y-4.35)
    if(h>.45&&w>.4)curtain(f,m,top-h-.85,w,h,.11,Math.ceil(w/1.72),lod,0x455764)
    if(lod<2)for(const [i,s] of shops.entries())storefront(f,s,grade(s.center),b.id+i,3.3,lod===0)
    return
  }
  if(b.id===162939766&&main)amstor(f,y,top,lod)
  if(b.id===199519495&&(main||edge===2))cityMall(f,y,top,lod,!!main)
  if(b.id===785827982)pyramid(f,y,top,lod,!!main)
  if(b.id===300598215&&edge===5)auroraCorner(f,y,top,lod)
  if(b.id===300598215&&(main||edge===4))aurora(f,y,top,lod,!main)
  if(b.id===112577418){
    if(main)supermarketGlass(f,y,top,lod)
    else{
      f.box(m,top-3.47,w,3.42,.14,.21,0xd9a036)
      f.box(m,top-3.62,w,.15,.79,.82,steel)
      for(let x=3;x<w-1;x+=4.25)f.pane(x,top-2.91,1.33,1.48,.2,5,0x53565b)
    }
  }
  // Preserve the indexed glass centre and walkable threshold. Only the
  // main entrance gives up its generic fascia to the photographed signs.
  for(const [i,s] of shops.entries()){
    const x=s.center,g=tower&&landing&&s===main?mean+landing.rise:grade(x)
    if(s!==main){
      if(lod<2)storefront(f,s,g,b.id+i,3.3,lod===0)
      continue
    }
    if(expo||tower)curtain(f,x,g+.08,s.width-.16,2.74,.27,4,lod,0x27323b)
    else displayGlass(f,x,g+.08,s.width-.16,2.74,retailStyle(b,0).index)
    const door=shopDoor(s)
    for(const a of [x-s.width/2,door+.69,x+s.width/2])f.box(a,g,.095,2.89,.4,.19,steel)
    f.box(x,g+2.74,s.width,.09,.39,.2,steel)
    f.box(door,g-.18,1.68,.26,.84,.9,silver)
    if(!lod)f.box(door+.51,g+.86,.044,.52,.44,.18,white)
  }
}
