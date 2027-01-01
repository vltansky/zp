import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {ridgedRoof} from '../roofline.ts'
import {dressing} from '../shopTrim.ts'
import {shopDoor,visibleFronts} from '../storefronts.ts'
import type {Place} from './place.ts'

// The repair yard opposite Silpo. Both closed gates stay on the surveyed
// shell. The south one is shifted west to fit. See kruhova-workshop.md.
export const place:Place={name:'kruhova-workshop',buildings:[[93_000_024_949,{
  facade({b,building,ring,bottom,top,elevation,lod}){
    const {p}=building
    if(ring.length!==4||p[2]!==ring[2])return false
    const repair=visibleFronts(building)?.get(p[2])?.find(s=>'node' in s.source&&s.source.node===2452658036)
    const blue=0x22577c
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%4],b),w=f.length
      f.panel(w/2,bottom,w,top-bottom,0,0xb9aa95,b.brick)
      if(i===3)ridgedRoof(f,top+.01,8.5,top+.91,0,0x827266,0x675752,.12)
      if(i<2)continue
      const south=i===3,x=south?w-3.3:repair?shopDoor(repair):11,width=south?6:5.2
      const y=elevation(f.x+f.u*x,f.z+f.v*x)
      const fence=y+2.06
      f.panel(w/2,bottom,w,fence-bottom,.04,south?0x79a3ad:0x724737,b.steel)
      if(!south){
        f.panel(w/2,fence-.92,w,.92,.055,0xb9b8aa,b.steel)
        for(const u of [5,16,21])f.pane(u,top-.87,1.68,.62,.04,4,0x617185)
      }
      if(!lod)for(let j=1;j<10;j++)f.panel(w/2,fence-j*.19,w,.027,.07,south?0x4e798e:0x543932)
      const frame=south?blue:0x393634
      f.panel(x,y-.14,width,2.68,.09,frame)
      for(const s of [-1,1])f.panel(x+s*width/4,y-.08,width/2-.12,2.52,.11,south?0xe0b12b:0xaaa99f,b.steel)
      f.panel(x,y+1.04,width,.07,.13,frame)
      if(!south)f.panel(x,y+1.13,width-.18,.96,.14,0xf0bd43)
      if(lod!==2){
        f.text(south?'ЗВАРЮВАННЯ':'СТО',x,y+(south?1.57:1.3),south?.44:.65,.16,south?blue:0x9a3420)
        if(south)f.text('КОНДИЦІОНЕРИ',x,y+1.18,.29,.16,blue)
      }
      if(!south&&!lod&&repair){
        const {row}=dressing(repair,building.id,false)
        markDoor(f,'shop',x,y,{name:repair.name,row,span:[-width/2,width/2]})
      }
    }
    return true
  }
}]]}
