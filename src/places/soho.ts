import {markDoor} from '../doorways.ts'
import {Face,type Vertex} from '../masonry.ts'
import type {Place} from './place.ts'

// The rounded front looks north to the stop, then east along Sobornyi.
// The ridge and the division of the glazing are estimates (docs/places/soho.md).
export const place:Place={name:'soho',buildings:[[300601884,{
  shell({building:{p},b,bottom,y,top,elevation,lod}){
    if(p.length!==16||p[0][0]!==4523.8)return false
    const eave=y+4.1
    for(let i=0;i<p.length;i++){
      const f=new Face(p[(i+1)%p.length],p[i],b),w=f.length,x=w/2
      const dx=4541-f.x,dz=3220-f.z
      const peak:Vertex=[dx*f.u+dz*f.v,top,dz*f.u-dx*f.v]
      f.poly([0,eave,0],[w,eave,0],peak,peak,0x9b978e)
      f.panel(x,bottom,w,eave-bottom,0,0x904f39)
      if(i===15)continue
      const g=elevation(f.x+x*f.u,f.z+x*f.v)
      f.panel(x,eave-1,w,1,.02,0xc4a982)
      f.panel(x,eave-.13,w,.13,.06,0x624333)
      if(i===3&&lod<2)f.text('КАФЕ',x,eave-.79,.55,.07,0xfff4d4)
      const door=i===5
      const n=Math.ceil(w/3.6),step=w/n
      for(let j=0;j<n;j++){
        const u=step*(j+.5),sill=g+(door?0:.43)
        f.panel(u,sill,step-.25,eave-sill-1.04,.03,0x432f26)
        if(lod<2)f.pane(u,sill+.08,step-.45,eave-sill-1.23,.055,5,0x424749)
        if(!lod)f.panel(u,sill,.065,eave-sill-1.04,.07,0x513228)
      }
      if(!lod&&door)markDoor(f,'door',x,g,{name:'Кафе'})
      const a=eave-.96
      f.poly([-.28,a-.38,1.15],[w+.28,a-.38,1.15],[w,a,0],[0,a,0],0xd9c9ae)
      f.panel(x,a-.5,w+.56,.12,1.15,0xbba88d)
    }
    return true
  }
}]]}
