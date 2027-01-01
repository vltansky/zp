import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

const red=0x882332,trim=0xd9d9d4,steel=0x464348

export const place:Place={name:'mcFoxy',buildings:[[353746709,{
  shell({building:{p},ring,b,cap,roof,top,bottom,elevation,lod}){
    if(p.length!==4)return false
    cap(b,ring,top,roof)
    for(const [i,a] of p.entries()){
      const f=new Face(p[(i+1)%4],a,b),w=f.length,m=w/2
      const street=i===1,side=i===0
      f.panel(m,bottom,w,top-bottom,0,trim)
      f.panel(m,bottom,w,top-7.35-bottom,.02,steel)
      f.box(m,top-.38,w,.38,.32,.34,trim)
      const count=street?18:side?4:Math.ceil(w/4),step=w/count
      for(let j=0;j<count;j++){
        const x=step*(j+.5),g=elevation(f.x+f.u*x,f.z+f.v*x)
        const door=street&&j===count-2
        if(!street||j<count-7){
          f.pane(x,top-3,step-.13,2.5,.05,6,0x8e9da6)
          if(!lod)f.panel(x,top-3,.07,2.5,.08,trim)
        }
        if(!street&&!side||street&&j<4)continue
        const sill=g+(door?0:.3)
        f.panel(x,sill,step-.16,top-4.57-sill,.06,door?0x25323b:0x475764)
        if(lod!==2){
          f.panel(x,top-5.28,step-.16,.07,.085,steel)
          f.panel(x,top-5.21,step-.16,.62,.085,0x778796)
        }
        if(door||!lod)f.panel(x,sill,.08,top-4.57-sill,.09,trim)
        if(door){
          f.box(x,top-4.6,step+.14,.16,.69,.7,red)
          if(lod!==2){
            for(const d of [-1,1]){
              f.panel(x+d*(step/2-.08),g,.18,top-4.58-g,.12,red)
              f.panel(x+d*.2,g+.87,.065,.53,.14,trim)
            }
          }
          if(!lod)markDoor(f,'shop',x,g,{name:'McFoxy',span:[-step/2,step/2]})
        }
      }
      if(!street&&!side)continue
      f.box(m,top-4.45,w,1.38,.24,.25,side?red:trim)
      if(side)continue
      const band=7*step,centre=w-band/2
      f.box(centre,top-4.46,band,4.04,.29,.31,red)
      if(lod===2)continue
      for(let k=1;k<12;k++)f.panel(centre,top-4.45+.33*k,band,.035,.31,0x69232b)
      f.text('McFoxy',w-2.6*step,top-2.72,1.65,.35,0xfff8e4)
      f.text('DRIVE',5.5*step,top-4.19,.82,.28,red)
    }
    return true
  }
}]]}
