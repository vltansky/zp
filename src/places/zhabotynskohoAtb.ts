import {shopMark} from '../chains.ts'
import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {interiors} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {allDay} from '../shopHours.ts'
import type {Place} from './place.ts'

const blue=0x1369ac,trim=0x164d83,cream=0xe9cd88,white=0xf4f2e8

// The shop joins a round hall to a straight wing. The short return
// between them holds the only mapped entrance (Жаботинського, 52-А).
export const place:Place={name:'zhabotynskoho-atb',buildings:[[523524844,{
  facade({building:{p,entrances},b,ring,top,bottom,elevation,lod}){
    const entry=entrances?.[0]
    if(!entry||p.length!==19)return false
    const market=interiors.indexOf('market')
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,x=w/2
      const grade=(s:number)=>elevation(a[0]+s*f.u,a[1]+s*f.v)
      const round=w<5,band=round?1.22:1.06
      f.panel(x,bottom,w,top-bottom,0,round?cream:0xdac7a2,b.paint)
      f.panel(x,bottom,w,grade(x)+.24-bottom,.012,0x8d8171)
      // Carry the blue ribbon across the joints of the short circular chords.
      f.box(x,top-band,w+(round?.078:.02),band,.21,.23,blue)
      f.box(x,top-.1,w+(round?.09:.04),.1,.24,.26,trim)
      if(!lod)f.box(x,top-band,w+.06,.07,.24,.26,white)
      if(a===p[8]){
        const span=w*.51,n=7,step=span/n
        f.panel(span/2,bottom,span,top-band-bottom,.04,trim)
        for(let j=0;j<n;j++){
          const u=(j+.5)*step,y=grade(u)+.19
          displayGlass(f,u,y,step-.1,top-band-y-.1,market,[j,n,span],false,.08,allDay)
          if(!lod)f.panel(u,top-band-.79,step,.065,.11,blue)
        }
        if(lod<2)f.text('ПРАЦЮЄМО ЦІЛОДОБОВО',span/2,top-.86,.59,.245,white,true)
      }
      if(a!==p[9])continue
      const door=(entry[0]-a[0])*f.u+(entry[1]-a[1])*f.v,y=grade(door)
      f.panel(x,y-.08,w,top-band-y+.08,.045,trim)
      for(const [l,r] of [[.08,door-1.41],[door+1.41,w-.08]]){
        displayGlass(f,(l+r)/2,y+.19,r-l,top-band-y-.29,market,undefined,false,.08,allDay)
      }
      for(const s of [-1,1]){
        const u=door+s*.68
        f.panel(u,y+.02,1.33,2.44,.11,white)
        displayGlass(f,u,y+.14,1.19,2.23,market,undefined,false,.14,allDay)
        if(!lod)f.box(door+s*.16,y+.81,.04,.62,.22,.08,white)
      }
      f.box(door,y+2.49,3.3,.18,.92,.94,blue)
      f.box(door,y+2.67,2.38,top-y-2.67,.29,.31,blue)
      shopMark(f,'atb',door,y+2.7,2.17,top-y-2.78,.32)
      if(!lod)markDoor(f,'shop',door,y,{name:'АТБ',row:allDay,span:[-1.36,1.36]})
    }
    return true
  }
}]]}
