import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {ivanovaTower} from './scenery/singleStoreyServices.ts'

// Pre-restoration silhouette. The broken cap reads as a shallow sloping
// surface behind the parapet. Recesses are closed, even on the ground floor.
export const place:Place={name:'ivanova-water-tower',buildings:[[ivanovaTower,{
  shell({b,ring,y,bottom,lod}){
    if(ring.length!==8)return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%8],b),w=f.length,x=w/2,centre=-x/Math.tan(Math.PI/8)
      f.panel(x,bottom,w,y+19.6-bottom,0,0xb47e5a,b.brick,2)
      f.poly([0,y+19.6,0],[w,y+19.6,0],[x,y+20,centre],[x,y+20,centre],0x463b38)
      for(const [h,d] of [[1,.08],[12.8,.14],[15.1,.11],[19.3,.28]]){
        if(lod===2)f.panel(x,y+h,w,.3,.03,0x815c45)
        else f.box(x,y+h,w+d*.82,.3,d,d+.02,0x815c45)
      }
      // A pointed niche with a narrow opening, then twin slots above the belt.
      f.panel(x,y+1.3,1.8,9.2,.025,0x82553b,b.brick,2)
      f.poly([x-.9,y+10.5,.025],[x+.9,y+10.5,.025],[x,y+11.65,.025],[x,y+11.65,.025],0x82553b)
      f.panel(x,y+7.7,.8,2.55,.06,0x2f2521)
      f.poly([x-.4,y+10.25,.06],[x+.4,y+10.25,.06],[x,y+10.83,.06],[x,y+10.83,.06],0x2f2521)
      for(const u of [x-.54,x+.54]){
        f.panel(u,y+16,.59,1.53,.05,0x372d29)
        if(!lod)f.box(u,y+17.53,.85,.16,.12,.13,0x916549)
      }
      if(!lod){
        f.box(x,y+12.45,w+.08,.18,.09,.11,0x946a4f)
        f.box(x,y+18.96,w+.15,.34,.19,.21,0x996d50)
      }
    }
    return true
  }
}]]}
