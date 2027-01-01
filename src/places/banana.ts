import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

const dark=0x2f2927,cream=0xd9d0b7

export const place:Place={name:'banana',buildings:[[300601890,{
  shell({b,building:{p},bottom,y,top,elevation,lod,cap,ring}){
    if(p.length!==4)return false
    const deck=top-1.08
    cap(b,ring,deck,dark)
    for(const edge of [0,1,2,3]){
      const f=new Face(p[(edge+1)%4],p[edge],b),w=f.length
      f.panel(w/2,bottom,w,deck-bottom,0,dark)
      if(edge===2)continue // meets the office wall
      f.panel(w/2,deck-1.05,w,.91,.08,cream)
      const count=edge===3?2:4,step=w/count
      for(let j=0;j<count;j++){
        const x=(j+.5)*step,g=elevation(f.x+x*f.u,f.z+x*f.v)
        const door=edge===1&&j===1,sill=g+(door?0:.19)
        f.pane(x,sill,step-.21,deck-1.14-sill,.043,5,0x364042)
        if(lod===2)continue
        f.panel(x,sill,.075,deck-1.14-sill,.06,dark)
        if(door){
          f.panel(x,deck-1.71,step-.17,.61,.078,dark)
          f.text('BANANA',x,deck-1.6,.4,.09,0xf6edd2)
          if(!lod)markDoor(f,'door',x,g,{name:'Banana'})
        }else if(edge===1){
          // Pair of sloping trims over each of the avenue windows.
          for(const sign of [-1,1]){
            const end=x+sign*(step/2-.14),h=deck-1.25
            const l=Math.min(x,end),r=Math.max(x,end)
            const left=sign<0?h-.46:h,right=sign<0?h:h-.46
            f.poly([l,left,.08],[r,right,.08],[r,right+.06,.08],[l,left+.06,.08],0xc79667)
          }
        }
      }
      f.panel(w/2,deck+.9,w,.1,.01,dark)
      for(let j=0;j<=count*2;j++)f.panel(j*w/(count*2),deck,.055,1,.012,dark)
      if(!lod)f.panel(w/2,deck+.47,w,.04,.014,dark)
    }
    return true
  }
}],[60905873,{
  // Preserve the mapped ground-floor stores and both courtyard wings.
  upperBay:edge=>edge===0||edge===1,
  facade({b,building:{p},y,top,lod}){
    const rise=(top-y-.66)/5
    for(const edge of [0,1]){
      const f=new Face(p[edge+1],p[edge],b),w=f.length,n=Math.round(w/4.8),step=w/n
      f.panel(w/2,y+rise,w,top-y-rise,.15,0xcbcfc9)
      for(let j=1;j<5;j++){
        const h=y+rise*j+.46
        f.panel(w/2,h,w,1.82,.18,0x354e69)
        for(let i=0;i<n;i++){
          const x=(i+.5)*step
          f.pane(x,h+.025,step*.72,1.77,.2,5,0x99a7b2)
          if(!lod)for(const d of [-1,1])f.panel(x+d*step*.12,h,.047,1.82,.22,0xd7dbda)
        }
      }
    }
    return false
  }
}]]}
