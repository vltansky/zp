import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {workshopWall} from '../workshopWall.ts'
import type {Place} from './place.ts'

// Charivna 62, September 2016. The driveway faces edge 1 → 0.
// Four shutter widths are estimates. The address node identifies the service.
export const place:Place={name:'charivna-wash',buildings:[[476436607,{
  facade({b,building,ring,bottom,top,elevation,lod,tint}){
    const {p}=building
    if(p.length!==6||ring[4]!==p[1])return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
      f.panel(w/2,bottom,w,top-bottom,0,i===4?0xd7d9d9:tint,b.stucco)
      f.box(w/2,top-.16,w,.16,.095,.12,0x595f63)
      if(i!==4){workshopWall(f,top,1,elevation,lod);continue}
      const grade=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
      const trim=0xe7e9e7,frame=0x28363e,blue=0x27557b
      const head=top-.83
      for(const x of [4.3,10,23.7,29.4]){
        const y=grade(x),h=head-y
        f.panel(x,y-.16,4.37,h+.24,.05,frame)
        f.panel(x,y-.08,4.08,h,.07,blue,b.steel)
        if(lod===2)continue
        for(const side of [-1,1])f.panel(x+side*.91,y+h*.55,1.68,.43,.093,0x1e323f)
        if(!lod)for(let k=1;k<7;k++)f.panel(x,y+h*k/7,4.07,.029,.084,0x193e5f)
      }
      const m=16.85,y=grade(m)
      f.box(m,bottom,7.42,y-bottom+.24,.12,.15,frame)
      for(let j=-2;j<=2;j++){
        const sill=j?y+.24:y-.06
        f.pane(m+j*1.38,sill,1.36,head-sill,.11,6,0x476a80)
      }
      for(let k=0;k<=5;k++)f.panel(m+(k-2.5)*1.38,y,.11,head-y,.14,trim)
      f.panel(m,y+2.13,6.95,.1,.14,trim)
      f.panel(m,y-.07,1.32,.32,.16,frame)
      if(!lod)markDoor(f,'door',m,y,{name:'Автомийка'})
      f.box(26.55,head+.09,10,.64,.21,.23,0xf2f0e5)
      if(lod!==2)f.text('АВТОМИЙКА',26.55,head+.16,.5,.235,0xaa3028,true)
    }
    return true
  }
}]]}
