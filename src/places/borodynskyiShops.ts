import {shopMark} from '../chains.ts'
import {markDoor} from '../doorways.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face} from '../masonry.ts'
import {displayGlass} from '../shopGlass.ts'
import {eaves} from './scenery/borodynskyiStreets.ts'
import {kontynent,stair} from './entrances/borodynskyiShops.ts'
import type {BuildingHooks,Place} from './place.ts'

const white=0xecebe4,tin=0xb9b9af,coal=0x383d41,steel=0x7e8284,cream=0xe5d4ae,amber=0xe7a324
const navy=0x284b6b,blue=0x355774,green=0x267344
const silpo=162870687,annex=154151525,strip=890594707,atb=154151544,market=154151528

// Edge numbers follow the survey, while Face walks the edge from its end.
// Entrances and the landing therefore share one distance from the left jamb.
type Plan={edges:number;front:number;door:number;wall:number;label?:string}
const shops=new Map<number,Plan>([
  [kontynent,{edges:8,front:6,door:stair.center,wall:cream,label:'Континент'}],
  [annex,{edges:4,front:2,door:.47,wall:tin,label:'VARUS'}],
  [silpo,{edges:8,front:7,door:.19,wall:amber,label:'Сільпо'}],
  [strip,{edges:4,front:1,door:.22,wall:cream}],
  [atb,{edges:6,front:5,door:.51,wall:tin,label:'АТБ'}],
  [market,{edges:4,front:1,door:.5,wall:cream,label:'ТЦ Маркет'}]
])

function glass(f:Face,x:number,y:number,w:number,h:number,n:number,lod:number){
  f.panel(x,y,w,h,.07,coal)
  for(let i=0;i<n;i++){
    const u=x-w/2+w*(i+.5)/n
    f.pane(u,y+.045,w/n-.075,h-.09,.092,i%4,0x9baebe)
    if(!lod)f.box(u-w/n/2,y,.066,h,.14,.08,tin)
  }
  f.panel(x,y+.68*h,w,.068,.14,tin)
}

function windows(f:Face,x:number,y:number,w:number,lod:number){
  if(lod===2){glass(f,x,y,w,2.12,4,lod);return}
  displayGlass(f,x,y,w,2.12,0,undefined,false,.16)
  const n=Math.ceil(w/1.65)
  for(let i=0;i<=n;i++)f.box(x-w/2+i*w/n,y,.08,2.12,.23,.12,white)
  f.panel(x,y+1.65,w,.07,.24,white)
}

function entrance(f:Face,x:number,y:number,lod:number,name?:string){
  f.box(x,y-.05,2.58,2.69,.27,.25,white,true)
  for(const s of [-1,1]){
    f.pane(x+s*.597,y+.035,1.12,2.43,.28,4,0x80909b)
    if(!lod)f.box(x+s*.145,y+.88,.044,.65,.37,.09,white)
  }
  if(!lod)markDoor(f,name?'shop':'door',x,y,name?{name}:undefined)
}

function terrace(f:Face,x:number,y:number){
  for(let i=0;i<stair.count;i++){
    const d=stair.landing+i*tread,h=y-riser*i
    f.box(x,h-1.65,stair.width,1.65,d,i?tread:d,0x918880,true)
    f.box(x,h-.055,stair.width,.06,d+.025,.09,0xdbb696,true)
  }
  for(const side of [-1,1]){
    const u=x+side*(stair.width/2-.08)
    for(const d of [.22,stair.landing,stair.landing+(stair.count-1)*tread]){
      const drop=d<=stair.landing?0:riser*(stair.count-1)
      f.box(u,y-drop-.05,.063,1.01,d,.065,white,true)
    }
    f.box(u,y+.92,.08,.07,stair.landing,stair.landing,white,true)
    for(const h of [.5,.92]){
      const d=stair.landing,end=d+(stair.count-1)*tread,a=y+h,b=a-riser*(stair.count-1)
      f.poly([u,a,d],[u,b,end],[u,b+.06,end],[u,a+.06,d],white)
      f.poly([u,a+.06,d],[u,b+.06,end],[u,b,end],[u,a,d],white)
    }
  }
}

function shoppingCentre(f:Face,x:number,y:number,lod:number){
  const w=f.length
  terrace(f,x,y)
  f.box(w/2,y+2.86,w,1.37,.29,.31,cream,true)
  for(let i=0;i<9;i++){
    const u=w*(i+.5)/9
    if(Math.abs(u-x)>3)windows(f,u,y+.38,w/9-.5,lod)
    f.box(i*w/9,y-1.25,.26,4.11,.26,.28,white)
  }
  f.box(x,y+2.81,9.5,.21,1.55,1.58,steel,true)
  f.box(x,y+2.97,9.56,.09,1.57,1.61,white,true)
  for(const [i,c] of [...'КОНТИНЕНТ'].entries()){
    const u=x+(i-4)*1.65
    f.text(c,u,y+4.02,2.01,.34,green)
    f.text(c,u,y+4.14,1.81,.36,0xfadd65)
    if(!lod)f.box(u,y+4,.055,1.65,.04,.09,steel)
  }
}

// In August 2016 the annex had pale raised letters, not the orange atlas sign.
function varus(f:Face,top:number,lod:number){
  const w=f.length,x=w/2,y=top+.55,u=x-4.4
  f.box(x,top-.56,w,.19,.25,.22,0xe97729,true)
  f.box(x,top-.37,w,1.1,.23,.3,white,true)
  if(lod<2){
    f.box(x,y+.3,12.2,.07,.08,.08,steel,true)
    f.box(u,y,.07,1.55,.07,.1,steel,true)
  }
  f.poly([u-1.35,y+1.47,.34],[u+1.35,y+1.47,.34],[u+.77,y+2.41,.34],[u-.77,y+2.41,.34],0xee5d1b)
  f.poly([u-.76,y+.38,.34],[u+.76,y+.38,.34],[u+1.35,y+1.43,.34],[u-1.35,y+1.43,.34],0x72ad24)
  for(const [i,c] of [...'VARUS'].entries()){
    const a=x-1.83+i*1.83
    if(lod<2)f.box(a,y,.065,1.45,.07,.1,steel,true)
    f.text(c,a+.06,y,2.82,.29,0x542638)
    f.text(c,a,y+.15,2.6,.34,0xfff6eb,true)
  }
}

function grocery(f:Face,x:number,y:number,lod:number){
  const w=f.length
  f.box(x,y-.62,2*x,10.3,.05,.12,white,true)
  glass(f,x-.35,y+4.72,2*x-1.4,2.84,12,lod)
  glass(f,x,y+.08,2*x-3.6,3.78,10,lod)
  f.box(x,y+3.82,2*x-3,.49,2.18,2.22,white,true)
  f.box(x,y+3.71,2*x-3,.11,2.18,2.22,steel,true)
  f.box(x,y+9.56,2*x+.14,.18,.17,4.5,white,true)
  shopMark(f,'silpo',x,y+7.09,8.6,2.85,.31)
  for(let i=0;i<4;i++){
    const step=(w-2*x)/4
    glass(f,2*x+step*(i+.5),y+.65,step-.34,3.56,5,lod)
  }
}

function toloka(f:Face,id:number,x:number,y:number,lod:number){
  const w=f.length,kiosk=id===strip
  const band=kiosk ? .49:1.01,tint=kiosk?green:id===atb?navy:blue
  f.box(w/2,y+2.74,w,band,.27,.3,tint,true)
  f.panel(w/2,y+2.72,w,.105,.29,id===market?cream:0xb5323b)
  const n=kiosk?10:6
  for(let i=0;i<n;i++){
    const u=w*(i+.5)/n
    if(Math.abs(u-x)>w/n/2+1.28)windows(f,u,y+.43,w/n-.52,lod)
  }
  if(kiosk){
    f.text('мережа магазинів',w*.84,y+2.84,.28,.32)
    for(let i=0;i<5;i++)f.panel(w*.93,y+.74+i*.29,.85,.22,.28,green)
  }else{
    f.box(x,y+2.59,5.74,.16,1.56,1.59,tin,true)
    if(id===atb){
      f.box(x,y+2.85,3.14,2.91,.34,.4,white,true)
      shopMark(f,'atb',x,y+2.91,2.83,2.79,.37)
    }else{
      glass(f,w/2,y+4.14,w-1.6,2.24,15,lod)
      f.text('ТЦ МАРКЕТ',x,y+2.84,.86,.32)
    }
  }
}

const model:BuildingHooks={replace({building,b,elevation,lod,cap}){
  const {p,id}=building,plan=shops.get(id)
  if(!plan||p.length!==plan.edges)return false
  const heights=p.map(a=>elevation(...a)),bottom=Math.min(...heights)-.85
  const top=heights.reduce((a,v)=>a+v,0)/p.length+eaves.get(id)!
  cap(b,p,top,steel)
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,x=w*plan.door
    const grade=(s:number)=>elevation(f.x+s*f.u,f.z+s*f.v)
    f.panel(w/2,bottom,w,top-bottom,0,plan.wall)
    f.panel(w/2,bottom,w,Math.min(heights[i],heights[(i+1)%p.length])+.38-bottom,.026,steel)
    f.box(w/2,top-.18,w+.1,.2,.13,.15,tin,true)
    if(!lod)for(let s=.6;s<w;s+=id===silpo ? .41:1.48)f.panel(s,bottom,.022,top-bottom-.2,.014,id===silpo?0xc1881b:0xa99e8f)
    if(i===plan.front){
      const y=id===kontynent?floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,elevation,stair):grade(x)+.04
      if(id===kontynent)shoppingCentre(f,x,y,lod)
      else if(id===silpo)grocery(f,x,y,lod)
      else if(id===annex){
        glass(f,w/2,y+2.95,w-1.08,2.48,13,lod)
        glass(f,w/2,y+.21,w-1.38,2.54,12,lod)
        f.box(x,y+2.7,7,.24,1.65,1.7,coal,true)
        varus(f,top,lod)
      }else toloka(f,id,x,y,lod)
      entrance(f,x,y,lod,plan.label)
    }else if(id===silpo&&i===0){
      const y=grade(w-10)
      f.box(w-10,y-.78,20,10.42,.044,.08,white,true)
      glass(f,w-10,y+4.72,19.7,2.84,10,lod)
      for(let s=3;s<w-20;s+=4.4)f.pane(s,top-3,1.68,1.36,.07,4)
    }else if(id===silpo&&i===6){
      for(let s=2.4;s<w-1;s+=4.4)f.pane(s,top-3,1.61,1.32,.07,4)
      for(const s of [8,16,24])f.box(s,grade(s)-.32,4.8,4.15,.12,.18,coal,true)
    }else if(id===atb&&(i===3||i===4)){
      f.box(w/2,top-2.5,w,1,.22,.24,navy,true)
    }
  }
  return true
}}

export const place:Place={name:'borodynskyi-shops',buildings:[...shops.keys()].map(id=>[id,model] as const)}
