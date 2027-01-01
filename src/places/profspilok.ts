import {Face} from '../masonry.ts'
import {house,pit} from './entrances/profspilok.ts'
import type {Place} from './place.ts'

// A shallow representation of the stairwell, like the one at Sobornyi 153.
// The ground floor above the northern end keeps its apartment windows.
export const place:Place={name:'profspilok',buildings:[[house,{
  facade({building:{p},b,elevation,lod}){
    if(p.length!==6)return false
    const f=new Face(p[5],p[4],b),{at,width,depth}=pit
    const m=f.length-at,l=m-width/2,r=m+width/2
    const grade=(a:number)=>elevation(f.x+a*f.u-depth/2*f.v,f.z+a*f.v+depth/2*f.u)
    const y=grade(m),iron=0x59393b
    f.box(m,y-.18,width,.79,depth,.17,0x8d8474)
    f.box(l+.09,y-.18,.18,.79,depth-.17,depth-.17,0x8d8474)
    if(lod===2)return false
    f.panel(m,y+.05,4.36,.52,depth+.01,0xeee9d7)
    f.text('ПАЛІТРА СМАКУ',m,y+.14,.33,depth+.03,0x623333)
    f.box(m,y+1.01,width,.055,depth-.06,.055,iron)
    for(let i=0;i<=10;i++)f.box(l+.08+(width-.16)*i/10,y+.61,.04,.4,depth-.06,.04,iron)
    const a=l+.18,d=depth-.17,top=grade(r)+.065
    f.poly([a,y+.02,d],[r,top,d],[r,top,0],[a,y+.02,0],0x251c1b)
    if(!lod)for(let i=0;i<7;i++){
      const x=r-.28*i,h=top-.003*i+.01
      f.poly([x-.05,h,d],[x,h,d],[x,h,0],[x-.05,h,0],0xb6ab9b-i*0x131313)
    }
    return false
  }
}]]}
