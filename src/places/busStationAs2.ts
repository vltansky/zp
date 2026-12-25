import {busHallId} from '../centre/worksPlan.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// Low hall of bus station АС-2: a row of kiosks and ticket windows under a
// brown roof that covers the waiting people. No photo shows a name board.
export const place:Place={name:'busStationAs2',buildings:[[busHallId,{replace:({b,building,elevation,lod})=>{
  // The mapped ring runs the other way round.
  const p=[...building.p].reverse(),g=p.map(q=>elevation(...q)),low=Math.min(...g)-.3,y=Math.max(...g)+.1,h=3
  const fs=p.map((q,i)=>new Face(q,p[(i+1)%4],b)),long=fs.map((f,i)=>({f,i})).filter(({f})=>f.length>25)
  for(const f of fs)f.panel(f.length/2,low,f.length,y+h-low,0,0xd3cec2)
  for(const {f,i} of long){
    const L=f.length,out=i===long[0].i?1.2:3.1,D=fs[(i+1)%4].length
    f.box(L/2,y+h,L+.6,.42,out,out+D/2+.05,0x6a4636)
    f.poly([L+.3,y+h-.01,0],[-.3,y+h-.01,0],[-.3,y+h-.01,out],[L+.3,y+h-.01,out],0x54402f,.6)
    const n=9,step=L/n
    for(let k=0;k<n;k++){
      const x=step*(k+.5)
      f.box(x,y,step-.35,.95,.08,.08,[0x3e6ea1,0xb9b2a4,0x9a3c31,0x4c7a56][(k*3+i)%4])
      f.pane(x,y+1,step-.5,1.35,.06,2+(k*5+i)%6,0x8496a0)
      if(out>2)f.box(step*k+.3,low,.12,y+h-low,out-.15,.12,0xd0a024,true)
      if(!lod&&k%3===1)f.box(x,y+2.42,step-.8,.4,.1,.05,0x2c5a9c)
    }
  }
  return true
}}]]}
