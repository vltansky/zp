import {Face} from '../masonry.ts'
import {ridgedRoof} from '../roofline.ts'
import type {BuildingHooks,Place} from './place.ts'

// The two projecting street wings have paired windows and a shallow red
// roof. The porch is recessed behind pale piers. See docs/places/kichkas-north.md.
const stone=0xbab7aa,trim=0xe3dece,red=0xb5523c
const block:BuildingHooks={shell({building,b,ring,y,top,bottom,cap,elevation}){
  const p=building.p
  if(p.length!==42)return false
  cap(b,ring,top,red)
  // The sidewalk is higher than the rear yard. Keep both window rows
  // level across the wings, with the low sills clear of the uphill grade.
  const grade=Math.max(y,...p.map(q=>elevation(...q)))
  const rise=(top-grade)/2
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,m=w/2
    const wing=i===29||i===39,porch=i===33
    f.panel(m,bottom,w,top-bottom,0,stone,b.paint)
    f.panel(m,bottom,w,grade+.31-bottom,.014,0x857c70,b.basement)
    f.box(m,top-.36,w,.36,.19,.2,trim,true)
    if(wing){
      ridgedRoof(f,top+.01,15.25,top+.98,6.8,red)
      f.box(m,top-.15,w+.34,.16,.33,.35,red,true)
    }
    if(porch){
      for(let j=0;j<4;j++)f.box(.35+j*(w-.7)/3,bottom,.51,top-bottom,.52,.53,trim)
      f.box(m,grade+rise-.1,w,.32,.68,.69,trim,true)
      f.box(m,top-.52,w,.53,.69,.7,trim,true)
    }
    if(i===30||i===38)continue
    const bays=wing?4:porch?3:Math.floor(w/2.65)
    for(let k=0;k<bays;k++){
      const x=(k+.5)*w/bays
      for(let j=0;j<2;j++){
        const sill=grade+.63+j*rise
        if(wing){
          for(const s of [-1,1])f.roomWindow(x+s*.99,sill,1.37,1.68,.055,(k+j)%8,trim)
        }else f.roomWindow(x,sill,porch?2.85:1.46,1.68,.055,(k+j)%8,trim)
      }
    }
  }
  return true
}}

export const place:Place={name:'kichkas-north',buildings:[[996875666,block]]}
