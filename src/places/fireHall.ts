import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// Two public street views, 2016. Keep the entire mapped footprint closed.
// The rear bar rises above the low plastered frontage (docs/places/fire-hall.md).
export const place:Place={name:'fire-hall',buildings:[[303929126,{
  shell({building,b,ring,bottom,top,y,elevation,lod,cap}){
    const p=building.p
    if(p.length!==12||ring[0]!==p[11])return false
    const low=y+4.62,upper=[p[4],p[7],p[6],p[5]],roof=0x777675
    b.glass.residential=false
    cap(b,ring,low,roof)
    cap(b,upper,top,roof)
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
      f.panel(w/2,bottom,w,low-bottom,0,0xeee6ce,b.stucco)
      f.panel(w/2,bottom,w,y-bottom,.016,0xa49a7f)
      f.panel(w/2,low-.15,w,.15,.02,roof)
      if(a===p[0]){
        for(const at of [2.4,6.5,10.6,14.7])f.pane(at,low-3.84,1.45,2.36,.04,4)
        for(const at of [19.6,25.1,30.6,36.1]){
          const ground=elevation(f.x+at*f.u,f.z+at*f.v)
          f.panel(at,ground-.2,4.88,low-ground-.52,.045,0x3d4348)
          f.panel(at,low-2.45,4.28,1.15,.062,0x242d38)
          if(lod===0)for(const k of [-1,0,1])f.panel(at+k*1.16,ground-.15,.075,low-ground-.6,.076,0x787873)
        }
        f.panel(27.85,low-.72,22.64,.72,.08,0xdfdfdc)
        for(const at of [40.95,43.75,46.25])f.pane(at,low-4.05,2,2.93,.04,4)
      }else if(a===p[11]){
        for(const at of [2.6,6.2,9.8,13.4,17])f.pane(at,low-3.86,1.52,2.41,.04,4)
      }
    }
    for(const [i,a] of upper.entries()){
      const f=new Face(a,upper[(i+1)%4],b),w=f.length
      f.panel(w/2,low,w,top-low,0,0xb2aca2,b.brick)
      f.panel(w/2,top-.2,w,.2,.018,0x534f4e)
      const n=Math.round(w/4.5)
      for(let j=0;j<n;j++)for(let row=0;row<3;row++)
        f.pane((j+.5)*w/n,low+.54+row*(top-low)/3,2,1.48,.03,4)
    }
    return true
  }
}]]}
