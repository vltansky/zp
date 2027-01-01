import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {retailStyle} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {dressing} from '../shopTrim.ts'
import {shopDoor,visibleFronts} from '../storefronts.ts'
import type {BuildingHooks,Place} from './place.ts'
import {house,tenant} from './scenery/borodynskyiTradingHouse.ts'

const blue=0x39669c,white=0xe2e0d9,steel=0x696662,plinth=0x84817b

function lettering(f:Face,x:number,y:number){
  const word='ТД БОРОДИНСЬКИЙ'
  for(const [i,letter] of [...word].entries()){
    if(letter===' ')continue
    const u=x+(i-(word.length-1)/2)*1.32
    f.text(letter,u+.045,y-.046,1.83,.55,0x722c47)
    f.text(letter,u,y,1.83,.6,0xe85363,true)
  }
}

const shop:BuildingHooks={facade({building,b,ring,y,bottom,top,lod,elevation}){
  const row=visibleFronts(building)?.get(building.p[3])
  const store=row?.find(s=>'node' in s.source&&s.source.node===tenant)
  if(!store||ring[0]!==building.p[3])return false
  for(const [i,a] of ring.entries()){
    if(i===2)continue // shared wall
    const f=new Face(a,ring[(i+1)%4],b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,white)
    f.panel(w/2,bottom,w,y+.37-bottom,.02,plinth)
    f.box(w/2,top-1.39,w+.18,1.4,.41,.46,blue,true)
    f.box(w/2,top-.05,w+.2,.07,.46,.5,steel)
    if(!lod)for(let j=.1;j<w;j+=.19)f.panel(j,top-1.39,.023,1.32,.43,0x294f7b)
    if(i!==0)continue
    const x=store.center,door=shopDoor(store),g=elevation(f.x+door*f.u,f.z+door*f.v)
    const {row,hours}=dressing(store,house,false)
    const half=store.width/2
    f.panel(x,g-.13,store.width+.18,3.23,.11,steel)
    displayGlass(f,x,g+.02,store.width,2.98,retailStyle(store.source,house).index,undefined,false,.268,hours)
    for(const a of [-half,-half+1.62,0,half*.5,half])f.panel(x+a,g,.074,3.06,.31,white)
    f.panel(x,g+2.3,store.width,.075,.31,white)
    if(!lod)markDoor(f,'shop',door,g,{name:store.name,row,span:[x-half-door,x+half-door]})
    // The 2016 panorama shows windows below the pale canopy and an
    // uninterrupted blue cap over the adjoining, partly obscured bays.
    for(const [l,r] of [[6,x-half-.14],[x+half+.14,w-1.4]]){
      const n=Math.round((r-l)/3.22),step=(r-l)/n
      for(let k=0;k<n;k++){
        const c=l+step*(k+.5)
        f.panel(c,y+.3,step-.1,2.72,.07,steel)
        f.pane(c,y+.38,step-.25,2.56,.11,4,0x51606b)
        f.panel(c,y+2.44,step-.12,.06,.16,white)
        if(!lod)f.panel(c,y+.37,.055,2.57,.18,white)
      }
    }
    f.panel(2.75,y+.62,3.04,1.98,.08,0xd0a148)
    f.box(32.4,top-1.93,32.8,.57,2.45,2.49,white,true)
    f.box(32.4,top-1.39,32.93,.1,2.52,2.61,0x829e9e,true)
    lettering(f,x,top-1.29)
  }
  return true
}}

export const place:Place={name:'borodynskyi-trading-house',buildings:[[house,shop]]}
