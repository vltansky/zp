import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {bays} from './parts/openings.ts'

const wall=0xa9aba8,trim=0xd5d6d2,roof=0x7d7f7e,letters=0xc8262c,dark=0x3a4145,steel=0x6a6f70

// Platform photograph, 2010s: one long dark-glazed hall above a canopy, with
// the town name on the parapet. The square side has no source and stays plain.
function hall(f:Face,from:number,to:number,y:number,h:number,lod:0|1|2){
  const n=Math.round((to-from)/2.1),w=(to-from)/n
  f.panel((from+to)/2,y,to-from,h,.02,dark)
  for(const x of bays(from,to,n))f.pane(x,y+.12,w-.1,h-.24,.04,1,0x5f6b72)
  if(lod<2)for(let i=0;i<=n;i++)f.box(from+i*w,y,.16,h,.26,.24,steel)
  f.box((from+to)/2,y-.3,to-from+.3,.3,.3,.3,trim)
  f.box((from+to)/2,y+h,to-from+.3,.24,.3,.3,trim)
  if(!lod)f.panel((from+to)/2,y+h*.68,to-from,.09,.1,steel)
}

export const place:Place={name:'mariupolStation',buildings:[[104117341,{
  shell({building,b,ring,y,bottom,cap,lod}){
    const p=building.p
    if(p.length!==4)return false
    const top=y+13.6,lip=top+.35
    cap(b,ring,top,roof)
    for(const [i,a] of ring.entries()){
      const q=ring[(i+1)%ring.length],f=new Face(a,q,b),w=f.length
      f.panel(w/2,bottom,w,top-bottom,0,wall)
      f.box(w/2,top-.1,w+.3,.45,.15,.5,trim,true)
      f.panel(w/2,bottom,w,y+.55-bottom,.03,0x777a79)
      const platform=a===p[0]
      if(w>40){
        // The glazed run stops short of the far end, which is a blank grey block.
        const from=platform?1.2:8,to=platform?w-13:w-8
        hall(f,from,to,y+5.3,5,lod)
        f.panel(w/2,y+.6,w-3,3.1,.03,dark)
        for(const [k,x] of bays(1.5,w-1.5,26).entries()){
          const door=k%5===2
          f.pane(x,y+(door?.06:.75),2.5,door?3.3:2.65,.06,door?12:2,door?0xffffff:0xa9b2b5)
          if(lod<2)f.box(x+(w-3)/52,y+.1,.32,3.7,.22,.2,wall)
        }
        f.box(w/2,y+4,w-1,.34,platform?3.1:2.4,platform?3.1:2.4,trim,true)
        if(lod<2)for(const x of bays(1,w-1,14))f.box(x,bottom,.24,y+4-bottom,platform?2.9:2.2,.24,steel,true)
      }else for(const x of bays(2,w-2,6)){
        f.pane(x,y+5.6,2.2,4.4,.03,1,0x9aa5aa)
        f.pane(x,y+1.2,2.2,2.2,.03,2)
      }
      if(platform){
        const name='МАРІУПОЛЬ',step=2.55,size=2.8,middle=w*.36
        for(const [k,c] of [...name].entries()){
          const x=middle+(k-(name.length-1)/2)*step
          f.text(c,x,top-2.75,size,.2,0x6d1518)
          f.text(c,x,top-2.75,size,.32,letters)
        }
      }
    }
    // Rooftop plant room, set back from the platform edge.
    const r=new Face(p[0],p[3],b)
    r.box(r.length*.62,top,13,2.5,-9,8,wall,true)
    r.box(r.length*.62,lip+2.1,13.5,.25,-8.75,8.5,trim,true)
    return true
  },
}]]}
