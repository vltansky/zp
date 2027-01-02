import type {Vertex} from '../masonry.ts'
import {markDoor} from '../doorways.ts'
import {retailStyle} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {schedule} from '../shopHours.ts'
import {shopDoor} from '../storefronts.ts'
import type {Place} from './place.ts'

// Three dining-room windows left of the door, one small window to the right.
// Pale bands run behind the tapered jambs. The original emblems are omitted.
const cocoa=0x754f43,coffee=0x492d28,frame=0x49242a,cream=0xf0e5d8,honey=0xffdf8f
export const place:Place={name:'africana',buildings:[[60908515,{
  storefront(f,shop,g,seed,lod,near){
    const {width:w,center:x,name,source}=shop
    if(name!=='AFRICANA')return false
    const {index}=retailStyle(source,seed),door=shopDoor(shop),sill=g+.81
    const hours=schedule('cafe',seed,false)
    if(near)markDoor(f,'shop',door,g,{name,row:hours,span:[x-w/2-door,x+w/2-door]})
    f.box(x,g-.86,w,3.72,.19,.22,cocoa,true)
    f.box(x,g-.87,w,1.13,.208,.21,coffee)
    for(const edge of [x-w/2,x+w/2])f.box(edge,g-.64,.04,3.48,.242,.26,coffee)
    for(const h of [.83,1.4,1.97])f.panel(x,g+h,w,.047,.209,cream)
    f.box(x,g+2.28,w,.49,.226,.25,coffee)
    f.box(x,g+2.25,w,.036,.27,.28,cream)
    for(const [u,width] of [[x-4.55,.96],[x-2.25,1.35],[x,.96],[door+2.61,.98]]){
      f.box(u,sill-.075,width+.16,1.4,.26,.12,frame)
      displayGlass(f,u,sill,width,1.25,index,undefined,false,.268,hours)
      f.box(u,sill-.08,width+.2,.08,.34,.18,coffee)
      if(near)f.panel(u,sill+1.02,width,.04,.275,frame)
    }
    f.box(door,g-.23,1.62,2.51,.265,.094,frame)
    for(const side of [-1,1]){
      const leaf=door+side*.395
      f.panel(leaf,g+.45,.615,1.57,.276,cream)
      f.pane(leaf,g+.49,.548,1.49,.282,6,0x565359)
      if(near)f.box(door+side*.09,g+.91,.034,.36,.361,.09,cream,true)
      // The white joints are approximated with irregular polygons.
      const patch=(a:Vertex,b:Vertex,c:Vertex,d:Vertex,tint:number)=>{
        if(side>0)f.poly(a,b,c,d,tint)
        else f.poly(d,c,b,a,tint)
      }
      const a=door+side*.82
      const border=(h:number)=>a+side*(.38+h*.128)
      const b=g-.09,t=g+2.24
      patch([a,b,.342],[border(0),b,.342],[border(2.33),t,.342],[a,t,.342],cream)
      patch([a,b,.24],[a,b,.342],[a,t,.342],[a,t,.24],coffee)
      patch([border(0),b,.342],[border(0),b,.18],[border(2.33),t,.18],[border(2.33),t,.342],coffee)
      if(lod<2)for(let i=0;i<8;i++){
        const y=i*.29,h=y+.29
        const mid=a+side*(.176+.02*i+(i%2?.038:-.028))
        const end=border(y)-side*.027
        const slope=Math.sin(i*1.84+side)*.063
        patch([a+side*.022,b+y+.022,.35],[mid,b+y+.084+slope,.35],
          [mid-side*.026,b+h-.028+slope*.68,.35],[a+side*.041,b+h-.02,.35],cocoa)
        patch([mid+side*.035,b+y+.075+slope,.35],[end,b+y+.014,.35],
          [end,b+h-.025,.35],[mid+side*.03,b+h-.024+slope*.68,.35],coffee)
      }
    }
    f.box(door,g+2.17,3.06,.626,.43,.37,coffee,true)
    f.box(door,g+2.79,3.13,.045,.46,.43,cream)
    f.text(name,door,g+2.197,.556,.44,honey,true)
    return true
  }
}]]}
