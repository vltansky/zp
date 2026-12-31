import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face} from '../masonry.ts'
import type {Elevation} from '../types.ts'
import {institute,stair} from './entrances/ukrndiogaz.ts'
import type {Place} from './place.ts'

const blue=0x86a9c3,grey=0x939b9e,concrete=0xa2a09c,sill=0x566675,shadow=0x243449,white=0xe7e9e5

function entry(f:Face,elevation:Elevation,lod:number){
  const x=f.length*stair.center,h=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,elevation,stair)
  for(let i=0;i<stair.count;i++){
    const d=stair.landing+i*tread,y=h-i*riser
    f.box(x,y-1.32,stair.width,1.32,d,i?tread:d,concrete)
    for(const s of [-1,1]){
      const u=x+s*stair.width/2
      f.box(u,y-1.32,.39,1.99,d,i?tread:d,sill,true)
      f.box(u,y+.67,.42,.08,d,i?tread:d,white)
    }
  }
  f.box(x,h,7.4,3.49,.18,.24,concrete)
  f.box(x,h+3.34,7.62,.21,1.63,1.67,sill)
  f.box(x,h+3.53,7.62,.41,1.64,1.69,grey)
  f.panel(x,h,3.63,2.76,.21,white)
  for(const dx of [-1.29,-.43,.43,1.29]){
    f.pane(x+dx,h+.13,.78,2.49,.26,4,0x535c63)
    if(!lod)f.panel(x+dx,h+2.14,.81,.079,.29,white)
  }
}

export const place:Place={name:'ukrndiogaz',buildings:[[institute,{shell({building,b,ring,bottom,y,cap,lod,elevation}){
  const p=building.p,h=y+15.45
  cap(b,ring,h+2.2,sill)
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%4],a,b),m=f.length/2,w=f.length,front=i===stair.edge
    f.panel(m,bottom,w,y+.65-bottom,0,sill,b.basement)
    f.panel(m,y+.65,w,14.8,0,front?blue:grey,front?b.paint:b.stucco)
    f.panel(m,h,w,2.2,0,shadow)
    f.box(m,h+1.72,w+2.3,.88,1.15,1.2,blue,true)
    if(i%2===0)continue
    // Four ribbons with a darker continuous strip behind the cantilever.
    for(let k=0;k<4;k++){
      const base=y+1.32+3.53*k,frame=k<2?white:0x353d45
      f.box(m,base-.1,w-.96,.14,.22,.26,sill)
      f.panel(m,base,w-1,1.98,.04,frame)
      const n=48,step=(w-1)/n
      for(let j=0;j<n;j++){
        const x=.5+step*(j+.5)
        f.pane(x,base+.075,step-.086,1.83,.062,(j+3*k)%12,k<2?0xb1bec5:0x828a95)
      }
      f.panel(m,base+.62,w-1,.085,.076,frame)
    }
    if(front){
      if(!lod)for(let x=.48;x<w;x+=.43)f.panel(x,y+.65,.023,14.8,.018,0x597a92)
      entry(f,elevation,lod)
    }
  }
  return true
}}]]}
