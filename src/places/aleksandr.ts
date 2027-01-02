import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {cafe} from './scenery/aleksandrPlan.ts'

const cream=0xe7d7b4,ochre=0xc69363,wood=0x634538,dark=0x493835

// The covered terrace runs along the street, with the name above
// the short facade around the corner. Preserve the mapped perimeter.
function terrace(f:Face,y:number,lod:number){
  const w=f.length,span=w/8
  f.panel(w/2,y,w,2.46,.015,dark)
  for(let i=0;i<8;i++){
    const s=i*span
    f.box(s+.14,y,.28,2.48,.13,.16,ochre)
    if(lod)continue
    for(let k=1;k<=13;k++){
      const x=s+.27+(k-.5)*(span-.26)/13
      f.panel(x,y+.17,(span-.26)/13-.028,1.62+.12*Math.cos(k*Math.PI/7),.06,wood)
    }
  }
  // Roll the canvas back toward the flat roof.
  const n=6
  for(let i=0;i<n;i++){
    const angle=i*Math.PI/(2*n),next=(i+1)*Math.PI/(2*n)
    const depth=.12-2.18*(1-Math.cos(angle)),end=.12-2.18*(1-Math.cos(next))
    const h=y+2.4+1.48*Math.sin(angle),top=y+2.4+1.48*Math.sin(next)
    f.poly([0,h,depth],[w,h,depth],[w,top,end],[0,top,end],0xe9e2cd)
    // Close each end of the vault over the fence.
    f.poly([0,y+2.4,end],[0,y+2.4,depth],[0,h,depth],[0,top,end],cream)
    f.poly([w,y+2.4,depth],[w,y+2.4,end],[w,top,end],[w,h,depth],cream)
    if(lod<2)for(let j=0;j<=8;j++){
      const x=j*span
      f.poly([x-.04,h,depth+.02],[x+.04,h,depth+.02],[x+.04,top,end+.02],[x-.04,top,end+.02],0xad9574)
    }
  }
}

export const place:Place={name:'aleksandr',buildings:[[cafe,{shell({b,building:{p},bottom,y,cap,lod,elevation}){
  if(p.length!==4||Math.abs(p[0][0]+2531.51)>.2)return false
  const front=new Face(p[0],p[3],b),w=front.length
  const cut=(i:number):[number,number]=>[p[i][0]+2*front.u,p[i][1]+2*front.v]
  cap(b,[cut(0),p[3],p[2],cut(1)],y+3.85,wood)
  for(let i=0;i<4;i++){
    const f=new Face(p[(i+1)%4],p[i],b),m=f.length/2
    f.panel(m,bottom,f.length,y+2.4-bottom,0,cream)
    if(!i){terrace(f,y,lod);continue}
    const a=i===3?2:0,c=i===1?f.length-2:f.length
    f.panel((a+c)/2,y+2.4,c-a,1.45,0,cream)
    f.box((a+c)/2,y+3.73,c-a,.16,.16,.2,wood)
  }
  const x=w*.54,g=elevation(front.x+x*front.u,front.z+x*front.v)
  front.box(w*.55,y+3.02,w*.86,.19,.44,.48,ochre)
  for(let i=-2;i<=2;i++){
    const u=x+i*2.64,h=i?y+.46:g
    front.panel(u,h,2.32,y+2.87-h,.02,wood)
    if(lod<2)front.pane(u,h+.08,2.14,y+2.69-h,.04,i+4,0x5c5d57)
    if(!lod)front.panel(u,h,.08,y+2.82-h,.06,cream)
  }
  if(!lod)markDoor(front,'door',x,g,{name:'Александр'})
  front.text('КАФЕ',x-2.5,y+3.56,.79,.2,0xbe6b20)
  front.text('Александр',x+.74,y+3.56,.77,.2,dark)
  return true
}}]]}
