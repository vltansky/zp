import {Face} from '../masonry.ts'
import {markDoor} from '../doorways.ts'
import type {Place} from './place.ts'

// The low wing wraps the end of the apartment block. Keep the five inside
// faces blank where they touch the tower. See docs/places/lakhti.md.
export const place:Place={name:'lakhti',buildings:[[-1498754240,{
  facade({b,building,ring,bottom,top,elevation,lod}){
    const {p}=building
    if(p.length!==10)return false
    for(const [i,a] of ring.entries()){
      const next=ring[(i+1)%ring.length],edge=p.indexOf(next)
      if(edge>=3&&edge<=7)continue
      const f=new Face(a,next,b),w=f.length,m=w/2
      const blue=0x1e4788,cream=0xe6dfca,stone=0x85655b
      f.panel(m,bottom,w,top-bottom,0,cream,b.stucco)
      f.panel(m,bottom,w,top-bottom-5.1,.035,stone,b.basement)
      f.box(m,top-.22,w,.22,.13,.14,0x999b98)
      if(edge===1){
        for(let j=0;j<6;j++)f.pane(3+j*3,top-4.6,1.35,1.8,.06,6,0x465354)
      }
      if(edge!==0&&edge!==9)continue
      const door=edge===0?w*.28:m,y=elevation(f.x+door*f.u,f.z+door*f.v)
      const band=edge===0?14:22
      f.box(door,top-5.78,band,1.05,.38,.4,blue)
      f.box(door,top-4.39,band+.5,2.93,.14,.17,0xcdd3da)
      f.text(edge===0?'МЕБЛІ ТА ДЕКОР':'СПОРТИВНІ ТОВАРИ',door,top-3.38,.86,.17,blue)
      if(edge===0){
        // Two framed poster fields near the corner. No modern tenant logos.
        for(const x of [w-10.6,w-4.2]){
          f.box(x,top-5.87,6,5.32,.15,.17,0x6b737e)
          f.panel(x,top-5.69,5.7,4.95,.16,0xf2ecd9)
          f.panel(x,top-1.68,5.7,.94,.17,blue)
          f.panel(x,top-5.69,5.7,.57,.17,blue)
          f.text(x<w-8?'СПОРТ':'ВЗУТТЯ',x,top-1.5,.58,.19,cream)
        }
      }
      f.box(door,top-7.86,band-.6,2.06,.09,.11,blue)
      for(let j=-2;j<=2;j++){
        const sill=j?y+.24:y-.08,x=door+j*1.53
        f.pane(x,sill,1.49,top-5.77-sill,.14,6,0x3b566a)
        f.panel(x-.75,sill,.08,top-5.77-sill,.17,cream)
      }
      f.panel(door+3.81,y+.24,.08,top-y-6.01,.17,cream)
      f.panel(door,y+2.13,7.65,.1,.18,cream)
      if(!lod)markDoor(f,'door',door,y,{name:'Спортивні товари'})
    }
    return true
  }
}]]}
