import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// Two rows of dark patches on the 2016 aerial. Their purpose and height
// can't be read from above, so only reproduce the pattern on the roof.
const pairs=[.047,.121,.195,.268,.34,.415,.515,.586,.684,.755,.883,.955]

export const place:Place={name:'kichkas-hall',buildings:[[475603950,{
  facade({b,building,top}){
    const p=building.p
    if(p.length!==4||p[0][0]!==1026.09||p[1][1]!==-3021.45||building.type!=='industrial')return false
    const f=new Face(p[0],p[1],b),w=Math.hypot(p[3][0]-p[0][0],p[3][1]-p[0][1])
    function strip(x:number,z:number,width:number,depth:number,h:number,tint:number){
      const a=f.length*x-width/2,c=a+width,d=w*z-depth/2,e=d+depth
      f.poly([a,h,d],[a,h,e],[c,h,e],[c,h,d],tint)
    }
    for(const x of [.062,.126,.2,.275,.348,.43,.534,.602,.663,.726,.792,.857,.899])
      strip(x,.5,4.6,w-.7,top+.03,0x61615e)
    for(const x of pairs)for(const z of [.36,.71])
      strip(x,z,1.95,5.7,top+.06,0x393937)
    return false
  }
}]]}
