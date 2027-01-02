import type {Face} from '../../../../masonry.ts'
import type {Lod} from './masses.ts'

/** The small state arms of Ukraine, flat, standing on y. `h` is the full height. */
export function trident(f:Face,x:number,y:number,h:number,d:number,lod:Lod,col:number){
  const u=h/10,bar=(a:number,b:number,c:number,e:number,t=.9)=>{
    const l=Math.hypot(c-a,e-b),nx=-(e-b)/l*t/2,ny=(c-a)/l*t/2
    const at=(p:number,q:number):[number,number,number]=>[x+p*u,y+q*u,d+.02]
    f.poly(at(a-nx,b-ny),at(c-nx,e-ny),at(c+nx,e+ny),at(a+nx,b+ny),col)
  }
  for(const s of [-1,1]){
    f.box(x+s*3.1*u,y+2.4*u,.9*u,7*u,d+.02,.03,col)
    if(lod===2)continue
    for(const [a,b,c,e] of [[3.5,9.4,1.6,6.6],[1.6,6.6,1.3,3.9],[1.3,3.9,0,1.2]])
      s>0?bar(c,e,a,b,.75):bar(-a,b,-c,e,.75)
  }
  f.box(x,y+2.5*u,1.1*u,7.5*u,d+.02,.03,col)
  f.box(x,y+2.4*u,7*u,.9*u,d+.02,.03,col)
  f.box(x,y,.7*u,2.5*u,d+.02,.03,col)
}
