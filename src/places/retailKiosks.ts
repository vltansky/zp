import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {schedule} from '../shopHours.ts'
import {shopDoor,shopfronts} from '../storefronts.ts'
import type {BuildingHooks,Place} from './place.ts'
import {booths,type Booth} from './scenery/retailKiosks.ts'

const steel=0x576269,frame=0xe9e9df,sheet=0xbfc1bd

function kiosk(plan:Booth):BuildingHooks{
  return {facade({building,b,ring,top,bottom,elevation,lod}){
    const p=building.p
    if(p.length!==4||building.levels!==1||building.shop!=='kiosk')return false
    const cap=plan.cap??0xa2a9ac,band=top-(plan.skirt?1.32:.52)
    const shops=shopfronts.get(building)
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
      const edge=p.indexOf(a),front=edge===plan.front,shop=shops?.get(a)?.[0]
      const g=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
      const base=g(m)+.24
      f.panel(m,bottom,w,top-bottom,0,sheet)
      f.panel(m,bottom,w,base-bottom,.02,steel,b.basement)
      if(!lod)for(let x=.2;x<w;x+=.2)f.panel(x,base,.016,band-base,.008,0x929b9c)
      if(plan.skirt){
        f.poly([-.48,band,.48],[w+.48,band,.48],[w,top,.02],[0,top,.02],cap)
        f.box(m,band-.06,w+.96,.07,.5,.53,steel,true)
      }else{
        f.box(m,band,w+.28,top-band,.14,.16,cap,true)
        f.box(m,band-.06,w+.31,.075,.16,.18,plan.stripe??steel,true)
        if(plan.stripe)f.box(m,band,w+.31,.13,.16,.18,plan.stripe,true)
      }
      if(!front&&edge!==plan.side&&!shop)continue
      const sill=base+.59,span=w-.48,n=Math.max(2,Math.round(span/1.17)),step=span/n
      if(front&&plan.awning){
        f.poly([.08,band-.21,.74],[w-.08,band-.21,.74],[w-.08,band,.04],[.08,band,.04],cap)
        f.poly([.08,band,.04],[w-.08,band,.04],[w-.08,band-.21,.74],[.08,band-.21,.74],steel)
        f.box(m,band-.31,w-.14,.1,.76,.08,frame,true)
      }
      const door=shop?shopDoor(shop):undefined
      f.panel(m,sill,span,band-sill-.14,.035,frame)
      if(plan.shutter){
        f.panel(m,sill+.09,span-.16,band-sill-.33,.055,0xa7acae)
        if(!lod)for(let y=sill+.17;y<band-.23;y+=.093)f.panel(m,y,span-.21,.016,.07,steel)
      }else{
        for(let k=0;k<n;k++){
          const x=.24+(k+.5)*step
          if(door!==undefined&&Math.abs(x-door)<step/2+.44)continue
          f.pane(x,sill+.09,step-.105,band-sill-.32,.055,4+k%3,0x3d5667)
        }
        if(!lod)f.box(m,band-.57,span,.052,.088,.055,frame)
      }
      f.box(m,sill-.04,span+.08,.095,.24,.26,steel)
      // Keep existing shop interactions. No readable text behind the bus.
      if(shop&&door!==undefined){
        const y=g(door)
        f.box(door,y,1.24,band-.15-y,.26,.27,steel)
        f.pane(door,y+.26,1.04,band-.54-y,.28,5,0x3d5667)
        if(!lod){
          f.box(door+.39,y+.89,.046,.48,.35,.09,frame,true)
          markDoor(f,'shop',door,y,{name:shop.name,row:schedule('kiosk',0,false),span:[-.62,.62]})
        }
      }
    }
    return true
  }}
}

export const place:Place={name:'retail-kiosks',buildings:booths.map(plan=>[plan.id,kiosk(plan)] as const)}
