import {markDoor} from '../doorways.ts'
import {storefront} from '../facades.ts'
import {Face} from '../masonry.ts'
import {interiors} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {schedule} from '../shopHours.ts'
import {shopfronts} from '../storefronts.ts'
import type {BuildingHooks,Place} from './place.ts'
import {arcade,supermarket} from './scenery/tenisnaPlan.ts'

const trim=0xe0ddcf,steel=0x44525b,blue=0x23487b

// An uninterrupted band above a single shop, separate bays opposite it.
function ribbon(f:Face,x:number,w:number,y:number,h:number,lod:number){
  const count=Math.ceil(w/1.85),span=w/count
  f.panel(x,y,w,h,.058,steel)
  for(let i=0;i<count;i++){
    const u=x-w/2+span*(i+.5)
    f.pane(u,y+.1,span-.09,h-.2,.076,5,0x829eaa)
    if(!lod)f.panel(u,y+h*.68,span-.09,.061,.091,steel)
  }
  f.box(x,y-.05,w+.08,.09,.21,.23,trim)
}

function aerials(f:Face,y:number){
  for(const at of [5.8,f.length-6.2]){
    f.box(at,y,.7,.42,-2.1,.7,steel,true)
    f.box(at,y+.4,.12,3.6,-2.37,.12,steel,true)
    for(const h of [1.55,3.1])f.box(at,y+h,1.35,.083,-2.37,.12,steel,true)
    for(const s of [-1,1])f.box(at+s*.62,y+1.3,.28,2.03,-2.18,.25,trim,true)
  }
}

// Two 2016 views show the meat shop next to the market entrance,
// a red grocery frontage, Pit Stop and a door to the furniture floor.
// The middle tree hides the division of the grocery windows.
function tradingRow(f:Face,top:number,grade:(s:number)=>number,lod:number){
  const w=f.length,white=0xe6e5db,red=0xb12627
  const bays=[1.45,5.22,11.6,18.4,w-4.5,w-.88]
  const lintel=top-4.15
  const left=bays[0],right=bays[4],pitch=(right-left)/8
  ribbon(f,(left+right)/2,right-left,lintel+.05,3.26,lod)
  f.box((left+right)/2,top-.72,right-left+1,.22,.89,.92,trim)
  for(let j=0;j<=8;j++)f.box(left+j*pitch,lintel,.23,3.43,.34,.4,trim)
  for(let j=0;j<5;j++){
    const l=bays[j],r=bays[j+1],x=(l+r)/2,span=r-l
    const y=grade(x),cafe=j===3,meat=j===0,furniture=j===4
    const name=meat?'М’ясний':cafe?'Pit Stop':furniture?'Меблі':undefined
    const fascia=cafe?0x979ca6:meat?white:red
    const row=schedule(cafe?'cafe':furniture?'furniture':meat?'butcher':'deli',0,false)
    const kind=cafe?'cafe':furniture?'showroom':meat?'deli':'market'
    f.panel(x,y-.32,span,lintel-y+.32,.04,meat?white:0x972b29)
    const n=cafe?7:span>5?5:3,section=span/n,h=lintel-y-.91
    f.panel(x,y+.02,span-.21,h,.08,white)
    for(let i=0;i<n;i++){
      const door=i===(n-1)/2,u=l+(i+.5)*section
      displayGlass(f,u,y+(door?.09:.34),section-.105,h-(door?.15:.4),interiors.indexOf(kind),
        [i,n,span],false,.12,row)
      if(!lod&&door)f.box(u+section*.27,y+.87,.045,.62,.21,.11,white)
      if(furniture)f.panel(u,y+.25,section-.14,h-.32,.17,red)
    }
    if(!lod)markDoor(f,'shop',x,y,{name,row,span:[-span/2,span/2]})
    f.box(x,lintel-.89,span,.89,.29,.32,fascia)
    if(meat){
      for(const side of [l+.08,r-.08]){
        f.panel(side,y,.16,lintel-y,.31,white)
        if(!lod)for(let k=0;k<16;k++)f.panel(side,y+.06+k*.19,.11,.11,.33,k%2?red:blue)
      }
      f.text('М’ЯСНИЙ',x,lintel-.54,.41,.32,red)
      f.text('М’ЯСОКОМБІНАТ',x,lintel-.79,.19,.32,blue)
    }else if(cafe){
      f.text('PIT',x-.72,lintel-.73,.59,.32,red)
      f.text('STOP',x+.51,lintel-.73,.59,.32,white)
    }else if(furniture){
      f.text('МЕБЛІ',x,lintel-.7,.52,.32,white)
      if(!lod)f.text('2-Й ПОВЕРХ',x,y+1.67,.29,.21,white)
    }else{
      f.panel(x,lintel-1.53,span-.18,.59,.18,0xe2b643)
      if(lod<2)f.text(j===1?'БАКАЛІЯ':'КУРКА   РИБА',x,lintel-1.39,.29,.21,0x912821)
    }
  }
}

const shops:BuildingHooks={facade({building,b,ring,bottom,top,y,elevation,lod}){
  const atb=building.id===supermarket,front=building.p[atb?0:2]
  if(building.p.length!==(atb?4:6))return false
  const entry=shopfronts.get(building)?.get(front)?.[0]
  if(atb&&!entry)return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,x=w/2
    const grade=(s:number)=>elevation(f.x+f.u*s,f.z+f.v*s)
    if(atb)f.panel(x,bottom,w,top-bottom,0,0xdad7cd)
    else f.panel(x,bottom,w,top-bottom,0,0xd2c4a5,b.brick,2)
    f.panel(x,bottom,w,y+.49-bottom,.009,0x716f6b,b.basement)
    f.box(x,top-.26,w+.15,.35,.21,.26,steel)
    if(atb&&lod<2)for(let j=1;j<Math.round(w/1.32);j++)
      f.panel(j*w/Math.round(w/1.32),bottom,.018,top-bottom,.013,0x918f85)
    if(a!==front){
      if(w>12)ribbon(f,x,atb?w-2.3:2.87,top-2.68,1.63,lod)
      continue
    }
    if(atb&&entry){
      aerials(f,top)
      ribbon(f,x,w-1.5,top-3.09,2.26,lod)
      const {center,width}=entry,h=grade(center)
      storefront(f,entry,h,building.id,3.6,lod===0)
      for(const [l,r] of [[.48,center-width/2],[center+width/2,w-.48]]){
        const n=Math.round((r-l)/2),span=(r-l)/n
        f.box((l+r)/2,h+2.39,r-l,.57,.49,.51,blue)
        for(let j=0;j<n;j++){
          const s=l+(j+.5)*span
          displayGlass(f,s,h+.38,span-.06,1.93,interiors.indexOf('market'),[j,n,r-l])
          f.box(s-span/2,h+.27,.066,2.12,.32,.33,blue)
        }
        f.box((l+r)/2,h+.29,r-l,.1,.34,.35,steel)
      }
    }else tradingRow(f,top,grade,lod)
  }
  return true
}}

export const place:Place={name:'tenisna-retail',buildings:[[supermarket,shops],[arcade,shops]]}
