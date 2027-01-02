import {Face} from '../masonry.ts'
import {steps} from '../facades.ts'
import {schoolDoor} from '../schoolPorch.ts'
import {school49,gym49,entry49} from './scenery/school49.ts'
import {entryStair} from './entrances/school49.ts'
import type {BuildingHooks,Place} from './place.ts'

const pale=0xdfdbcf,white=0xe6e5df,base=0x8e9293,red=0x89443b,tar=0x777777
const facade:BuildingHooks={facade({building,ring,b,bottom,top,y,lod}){
  const gym=building.id===gym49,entry=building.id===entry49
  for(const [i,a] of ring.entries()){
    const end=ring[(i+1)%ring.length],f=new Face(a,end,b),w=f.length,m=w/2
    if(w<.1)continue
    f.panel(m,bottom,w,top-bottom,0,entry?red:pale,b.brick)
    f.panel(m,bottom,w,y+.57-bottom,.026,base,b.basement)
    f.box(m,top-.12,w+.06,.12,.1,.15,tar)
    if(entry){
      const p=building.p
      if(!((a===p[2]&&end===p[3])||(end===p[2]&&a===p[3])))continue
      const h=y+entryStair.rise
      steps(f,building.id,y,base)
      schoolDoor(f,m,h,2.7,white,2)
      for(const side of [-1,1]){
        const x=m+side*2.85
        f.pane(x,h+.23,2.65,2.14,.095,4,white)
        for(const t of [-1,0,1])f.panel(x+t*.65,h+.23,.07,2.14,.11,white)
      }
      f.box(m,h+2.72,8.35,.17,1.35,1.4,white,true)
      f.box(m,h+2.89,8.45,.07,1.39,1.45,tar,true)
      continue
    }
    const rows=gym?1:3,rise=(top-y-.58)/rows,n=Math.floor(w/(gym?5:3.8))
    if(n===0)continue
    // Broad white concrete lintels and grouped, pale-framed glazing.
    for(let row=0;row<rows;row++){
      const sill=y+(gym?1.06:.93)+row*rise,h=gym?2.75:rise*.64
      if(!gym)f.panel(m,sill+h+.1,w,.39,.025,white)
      for(let j=0;j<n;j++){
        const span=w/n,x=span*(j+.5),width=span*(gym?.64:.80)
        // The gym wall beside the recessed entry has a broad blind bay.
        if(gym&&a===building.p[4]&&end===building.p[3]&&j<2)continue
        f.pane(x,sill,width,h,.049,1+3*((row+j)%4),white)
        if(lod===2)continue
        for(const u of [-1,0,1])f.panel(x+u*width/4,sill,.066,h,.075,white)
        if(!gym)f.panel(x,sill+h*.68,width,.055,.079,white)
        f.box(x,sill-.08,width+.10,.08,.105,.15,white)
      }
    }
  }
  return true
}}

export const place:Place={name:'school49',buildings:[[school49,facade],[gym49,facade],[entry49,facade]]}
