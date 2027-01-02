import type {Place} from '../../place.ts'
import {edge,plot,walls} from './parts/walls.ts'

// The statue fell in February 2014; the granite stayed until August 2016.
const granite=0x77594f,dark=0x5d463f,pale=0x89695f

export const place:Place={name:'mykolaivEmptyPedestal',buildings:[[143461025,{
  replace({building,b,elevation,cap,lod}){
    const f=edge(building.p,1,b),w=f.length
    const centre=building.p.reduce(([x,z],q)=>[x+q[0]/4,z+q[1]/4],[0,0])
    const y=elevation(centre[0],centre[1]),low=Math.min(...building.p.map(q=>elevation(q[0],q[1])))-.4
    const tier=(x0:number,x1:number,d0:number,d1:number,from:number,to:number,col:number)=>{
      const ring=plot(f,x0,x1,d0,d1)
      const faces=walls(b,ring,from,to,col)
      cap(b,ring,to,pale)
      return faces
    }
    for(const [k,h] of [.22,.44,.66].entries())tier(k*.45,w-k*.45,-11.9+k*.45,-k*.45,low,y+h,k%2?granite:dark)
    tier(1.9,w-1.9,-9.3,-2.6,y+.5,y+1.5,granite)
    const m=w/2
    tier(m-2.3,m+2.3,-8.2,-3.6,y+1.4,y+2,dark)
    for(const g of tier(m-1.85,m+1.85,-7.75,-4.05,y+2,y+7.4,granite)){
      g.box(g.length/2,y+6.95,g.length+.3,.45,.15,.15,dark)
      if(lod)continue
      for(let k=1;k<5;k++)g.panel(g.length/2,y+2+k*.99,g.length,.03,.012,dark)
    }
    return true
  }
}]]}
