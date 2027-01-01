import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {rows} from './scenery/novhorodskyiMarket.ts'

const sheet=0xd0cfc5,roof=0x98a0a4,blue=0x414980,frame=0x595861

function strip(index:number):BuildingHooks{
  return {shell({building,b,ring,y,bottom,lod,cap}){
    const top=y+building.height!+.2,street=index<3
    cap(b,ring,top,roof)
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%4],b),w=f.length
      const front=a===building.p[0]&&street
      f.panel(w/2,bottom,w,top-bottom,0,sheet)
      f.panel(w/2,bottom,w,y+.28-bottom,.025,frame)
      f.box(w/2,top-.26,w+.08,.26,front?.56:.08,front?.6:.12,street?blue:roof,true)
      // The internal rows are visible only in plan. Keep plain sides.
      if(!front){
        if(!lod)for(let x=.2;x<w;x+=.42)f.panel(x,y+.27,.024,top-y-.53,.02,0x9f9d97)
        continue
      }
      const n=Math.round(w/3.45),pitch=w/n
      for(let j=0;j<n;j++){
        const x=(j+.5)*pitch
        f.box(x,top-.73,pitch-.05,.47,.43,.46,blue,true)
        if(index===0&&(j===n-1||j===n-2)){
          f.panel(x,y-.28,pitch-.13,top-y-.45,.04,0xb9b6ad)
          if(!lod)for(let h=.18;h<2.55;h+=.135)f.panel(x,y+h,pitch-.15,.018,.061,0x888781)
        }else{
          f.panel(x,y+.23,pitch-.16,top-y-.96,.045,frame)
          f.pane(x,y+.37,pitch-.34,top-y-1.21,.061,4,0x505561)
          if(lod<2)f.panel(x,y+.25,.06,2.3,.08,sheet)
        }
        f.panel(x-pitch/2+.04,y-.32,.095,top-y-.41,.09,blue)
      }
    }
    return true
  }}
}

export const place:Place={name:'novhorodskyi-market',buildings:rows.map(({id},i)=>[id,strip(i)] as const)}
