import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {shellId} from './scenery/piskyShellPlan.ts'

// Open concrete sections on Novokuznetska. The uppermost wall stops
// at the sill in some bays. No glazing, fittings or occupied rooms.
export const place:Place={name:'pisky-shell',buildings:[[shellId,{
  shell({building,ring,b,bottom,y,top,lod,cap}){
    if(building.type!=='construction'||ring.length!==42)return false
    const rise=(top-y-.66)/8
    cap(b,ring,top,0x898781)
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
      const tint=i%3===0?0xccc7bd:0xd7d3ca
      f.panel(w/2,bottom,w,top-bottom,0,tint,b.stucco)
      f.panel(w/2,bottom,w,y+.42-bottom,.03,0x858079)
      // Three window stacks on the stepped eastern end. The short
      // return nearest the neighbouring block is blank.
      if(w<3||i===5)continue
      const n=Math.max(1,Math.round(w/3.35)),bay=w/n
      for(let j=0;j<n;j++){
        const x=(j+.5)*bay
        const recessed=n>=5&&(j===1||j===n-2)
        const opening=recessed?bay-.38:1.65
        for(let floor=0;floor<8;floor++){
          const h=y+floor*rise
          f.panel(x,h+(recessed?.22:.86),opening,recessed?rise-.3:1.54,.04,0x312f2e)
          if(lod<2){
            if(recessed)f.box(x,h,bay,.2,.19,.26,0xa6a299,true)
            else f.panel(x,h+.86,opening,.14,.055,0x777269)
            if(!lod)f.panel(x+bay/2-.03,h,.055,rise,.02,0xaca89f)
          }
        }
        if(n>=5||i===1||i===3){
          f.box(x,top,bay,.56,0,.22,tint,true)
          if(recessed)continue
          for(const sign of [-1,1])f.box(x+sign*(bay+opening)/4,top+.56,(bay-opening)/2,1.64,0,.22,tint,true)
        }
      }
    }
    return true
  }
}]]}
