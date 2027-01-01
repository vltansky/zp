import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {retailStyle} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {dressing} from '../shopTrim.ts'
import {shopDoor,visibleFronts} from '../storefronts.ts'
import type {BuildingHooks,Place} from './place.ts'
import {bookshop,hall} from './scenery/lakhtynskaBooks.ts'

const white=0xebecea,blue=0x244a8e,frame=0xd5d6d0,base=0x756e66

function doors(f:Face,x:number,g:number,lod:number){
  for(const dx of [-.81,0,.81])f.panel(x+dx,g,.096,2.32,.33,white)
  f.panel(x,g+.02,1.66,.14,.33,white)
  f.panel(x,g+2.23,1.66,.1,.33,white)
  if(!lod)for(const dx of [-.105,.105])f.box(x+dx,g+.83,.044,.47,.39,.07,white,true)
}

const row:BuildingHooks={facade({building,b,ring,bottom,top,y,lod,elevation}){
  const shop=visibleFronts(building)?.get(building.p[0])?.find(s=>'node' in s.source&&s.source.node===bookshop)
  if(!shop||building.levels!==1)return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,frame)
    f.panel(w/2,bottom,w,y+.26-bottom,.025,base)
    f.box(w/2,top-1,w+.16,1,.46,.49,white,true)
    f.box(w/2,top-.06,w+.19,.08,.5,.54,0x969b99,true)
    if(a!==building.p[0])continue
    const x=shop.center,half=shop.width/2,door=shopDoor(shop)
    const g=elevation(f.x+door*f.u,f.z+door*f.v),{row,hours}=dressing(shop,hall,false)
    displayGlass(f,x,g+.02,shop.width,top-1.04-g,retailStyle(shop.source,hall).index,undefined,false,.268,hours)
    if(!lod)markDoor(f,'shop',door,g,{name:shop.name,row,span:[x-door-half,x-door+half]})
    doors(f,door,g,lod)
    for(const c of [x-half,x-half+1.63,x+half])f.panel(c,g,.086,top-1-g,.31,white)
    f.panel(x,g+2.3,shop.width,.083,.31,white)
    // Plain blue fields under the windows. The smaller lettering is unreadable.
    for(const [l,r,n] of [[.14,x-half,4],[x+half,w-.14,12]]){
      const step=(r-l)/n
      for(let j=0;j<n;j++){
        const c=l+(j+.5)*step,entry=l>10&&j===7
        const h=entry?y:y+.18
        f.pane(c,h,step,top-1-h,.16,4,0x738288)
        f.panel(c-step/2,h,.085,top-1-h,.21,white)
        f.panel(c,y+2.3,step,.075,.21,white)
        if(entry)doors(f,c,h,lod)
        else if(c<8||!lod)f.panel(c,h,.046,top-1-h,.21,white)
        if(c<8)f.panel(c,y+.21,step-.09,2.04,.17,0xb9b7ac)
        if(c>12&&c<16||c>28)f.panel(c,y+.17,step-.09,1.34,.2,blue)
      }
    }
    f.panel(w-.14,y,.12,top-1-y,.21,white)
    for(const [j,ch] of [...'КНИГИ'].entries())f.text(ch,2.62+j*.72,top-.94,.93,.5,blue)
  }
  return true
}}

export const place:Place={name:'lakhtynska-books',buildings:[[hall,row]]}
