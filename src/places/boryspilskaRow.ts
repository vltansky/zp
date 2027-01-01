import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {schedule} from '../shopHours.ts'
import {shopDoor,shopfronts} from '../storefronts.ts'
import type {Place} from './place.ts'
import {counter,east,end,middle,pawn,prostor} from './scenery/boryspilskaRow.ts'

const red=0xbc3023,silver=0xbabdbc,iron=0x494e51,ivory=0xedeae0,pink=0xce1860

export const place:Place={name:'boryspilska-row',buildings:[end,counter,middle,east,prostor,pawn].map(id=>[id,{
  facade({building,b,ring,top,bottom,elevation,lod}){
    const p=building.p
    if(p.length!==4||building.levels!==1)return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
      const front=a===p[0],side=id===end&&a===p[1]||id===pawn&&a===p[3]
      const grade=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
      const base=grade(m)+.32,band=top-.69
      f.panel(m,bottom,w,top-bottom,0,silver)
      if(!front&&!side)continue
      f.panel(m,bottom,w,base-bottom,.013,iron,b.basement)
      if(!lod){
        for(let x=.94;x<w;x+=.94)f.panel(x,base,.018,band-base,.014,0x8a8d8f)
        for(let y=base+.82;y<band;y+=.82)f.panel(m,y,w,.018,.013,0x8a8d8f)
      }
      f.box(m,band,w,.69,.19,.22,id===prostor?pink:red,true)
      f.box(m,band-.07,w,.07,.21,.22,iron)
      if(id!==prostor&&id!==pawn)f.box(.22,grade(.22)-.12,.43,band-grade(.22)+.12,.11,.13,red)
      if(side){
        if(id===end)f.box(m,band-.65,w-.82,.59,.18,.19,ivory)
        continue
      }

      const glass=(x:number,width:number,n:number,door=false)=>{
        const y=grade(x)+(door?.02:.5),h=band-y-.28,step=(width-.15)/n
        f.panel(x,y,width,h,.04,iron)
        for(let j=0;j<n;j++)f.pane(x+(j-(n-1)/2)*step,y+.09,step-.065,h-.18,.07,5+j%3,0x384c56)
        if(!door)f.box(x,y-.05,width+.08,.08,.2,.21,silver)
        if(!lod)f.box(x,band-.68,width,.046,.1,.04,iron)
      }
      const blind=(x:number,width:number)=>{
        const y=grade(x)+.3
        f.panel(x,y,width,band-y-.34,.04,iron)
        f.panel(x,y+.04,width-.15,band-y-.4,.06,0x939696)
        f.box(x,band-.51,width+.12,.19,.29,.29,iron)
        if(!lod)for(let t=y+.15;t<band-.54;t+=.11)f.panel(x,t,width-.16,.014,.08,0x707577)
      }
      const shop=shopfronts.get(building)?.get(a)?.[0]
      if(shop){
        // The door is on the right of the display in the August view.
        const x=id===prostor?w-shopDoor(shop):shopDoor(shop),y=grade(x)
        glass(x,1.48,2,true)
        if(id===counter)glass((x+.83+w-.19)/2,w-x-1.02,2)
        if(id===prostor){
          glass((x-.83+.49)/2,x-1.32,3)
          glass((x+.83+w-.17)/2,w-x-1,1)
          f.box(w-1.95,band-.025,3.87,.71,.255,.08,ivory,true)
          f.text('PRO',w-1.95-.62*1.12,band+.02,.62,.27,pink)
          f.text('STOR',w-1.95+.62*.84,band+.02,.62,.27,0x39132d)
          f.box(m,band-.32,w,.24,.31,.34,0x8f9491)
          f.box(m,band-.38,w,.06,.43,.46,iron)
        }else f.box(m,band-.35,w,.65,.48,.51,red,true)
        if(!lod){
          for(const s of [-.1,.1])f.box(x+s,y+.85,.037,.45,.14,.06,silver,true)
          markDoor(f,'shop',x,y,{name:shop.name,row:schedule(id===counter?'fast_food':'supermarket',0,false),span:[-.74,.74]})
        }
      }
      if(id===pawn){
        glass(m-.4,2.13,2)
        glass(w-1.05,1.22,1,true)
        f.box(m,band-.43,w-.53,.68,.29,.12,ivory,true)
        f.text('ЛОМБАРД',m,band-.36,.53,.31,0x15513a)
      }
      if(id===end)blind(m+.2,3.8)
      if(id===middle){
        glass(3.85,5.66,4)
        f.box(3.85,band-.28,6.15,.57,.3,.33,0xecba4a)
        blind(8.83,3.05)
        f.box(11.85,band-.42,2.3,.6,.32,.34,0xf3c438)
        glass(11.85,1.68,2)
      }
      if(id===east){
        f.box(1.75,band-.41,3.37,.76,.33,.34,red)
        glass(1.86,1.92,2,true)
        glass(5.87,4.43,3)
        blind(10.74,3.08)
        glass(15.9,5.61,4)
        for(const s of [3.51,12.51,w-.23])f.box(s,grade(s)-.1,.43,band-grade(s)+.1,.12,.14,red)
      }
    }
    return true
  }
}] as const)}
