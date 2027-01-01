import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {shopDoor,visibleFronts} from '../storefronts.ts'
import type {Place} from './place.ts'

// The glass drum faces the parking lot. Retain both mapped shop doors,
// including the side entrance facing the player in #878.
const white=0xe8e6df,steel=0x859395,red=0xb32220
export const place:Place={name:'charivna-amstor',buildings:[[200028071,{facade({building,ring,b,bottom,top,elevation,lod}){
  const p=building.p,shops=visibleFronts(building)
  if(p.length!==19||ring[0]!==p[18])return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
    const index=18-i,glass=index>=3&&index<=9
    const grade=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
    const g=grade(m),band=top-2.4
    f.panel(m,bottom,w,top-bottom,0,glass?steel:0xd8ab40)
    f.panel(m,band,w,2.4,.025,white)
    f.panel(m,bottom,w,g+.45-bottom,.03,0x747472)
    if(glass){
      const n=Math.ceil(w/2.5),bay=w/n
      for(let k=0;k<n;k++){
        const x=bay*(k+.5)
        f.pane(x,g+.46,bay-.1,2.96,.06,4+k%3,0x46707a)
        f.pane(x,g+3.6,bay-.1,band-g-3.68,.06,4+k%3,0x647e83)
        if(lod<2)f.box(k*bay,g+.38,.09,band-g-.38,.14,.15,white)
      }
      f.panel(m,g+3.45,w,.12,.09,steel)
      if(index===6){
        f.box(m,g+3.04,w,.36,1.12,1.18,red,true)
        f.panel(m,g,3,3,.17,steel)
        for(const side of [-1,1])f.pane(m+side*.7,g+.06,1.3,2.86,.2,5,0x324c54)
        if(!lod)markDoor(f,'door',m,g,{name:'Амстор'})
      }
      if(index===8)f.text('АМСТОР',m,band+.19,1.79,.105,red)
      if(index===6)f.text('СІЛЬПО',m,band+.3,1.48,.105,red)
    }else if(lod<2&&w>15){
      for(let x=3;x<w;x+=3)f.panel(x,g+.46,.045,band-g-.46,.04,0xb68f33)
    }
    for(const shop of shops?.get(a)??[]){
      const x=shopDoor(shop),y=grade(x)
      f.panel(x,y,2.45,2.86,.16,steel)
      for(const side of [-1,1])f.pane(x+side*.56,y+.08,1.04,2.68,.2,5,0x324c54)
      f.box(x,y+2.88,3,.54,.62,.68,red,true)
      if(!lod)markDoor(f,'shop',x,y,{name:shop.name})
    }
  }
  return true
}}]]}
