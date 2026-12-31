import {hipRoof} from '../../hipRoof.ts'
import {Face} from '../../masonry.ts'
import {schoolDoor} from '../../schoolPorch.ts'
import type {Point} from '../../types.ts'
import type {BuildingHooks} from '../place.ts'

// Mahara 5-A. The 1963 school photo shows a light three-storey classroom
// wing, tall paired sashes and a moulded eave. A low flat hall closes
// the opposite arm in the aerial. Keep the door on the mapped approach.
export const school80:BuildingHooks={shell({building:{p},b,y,bottom,top,elevation,lod,cap}){
  if(p.length!==10)return false
  const joint:Point=[p[0][0]+p[2][0]-p[1][0],p[0][1]+p[2][1]-p[1][1]]
  const main=[joint,...p.slice(2)].reverse()
  const hall=[p[0],p[1],p[2],joint].reverse()
  const low=y+5.98,cream=0xe2d9c6,stone=0x827368,metal=0x767771
  cap(b,hall,low,metal)
  cap(b,main,top,metal)
  hipRoof(b,main,top,195056875,0xbab8af,lod,false)
  for(const [i,a] of p.entries()){
    const gym=i===0||i===1||i===9,entry=i===4
    const f=new Face(p[(i+1)%p.length],i===9?joint:a,b)
    const w=f.length,m=w/2,eave=gym?low:top
    f.panel(m,bottom,w,eave-bottom,0,cream,b.stucco)
    f.panel(m,bottom,w,y+.95-bottom,.022,stone,b.basement)
    f.box(m,eave-.21,w+.44,.21,.25,.28,metal)
    if(lod<2)f.box(m,eave-.45,w+.28,.24,.15,.17,0xece5d7)
    const n=Math.floor(w/(gym?4.1:2.72))
    if(n<2)continue
    const bay=w/n
    for(let j=0;j<n;j++){
      const x=(j+.5)*bay
      for(let k=0;k<(gym?1:3);k++){
        if(entry&&!k&&Math.abs(x-m)<2.4)continue
        const h=y+(gym?2.51:1.32+k*3.44),width=bay*(gym?.78:.64)
        if(lod<2)f.panel(x,h-.16,width+.33,2.26,.03,0xc7bda9)
        f.pane(x,h,width,1.96,.056,4,0x9e958a)
        if(lod===2)continue
        f.panel(x,h,.075,1.96,.08,cream)
        f.panel(x,h+1.39,width,.075,.08,cream)
        if(!lod)f.box(x,h-.095,width+.26,.1,.18,.19,metal)
      }
    }
    if(entry){
      const g=elevation(f.x+f.u*m,f.z+f.v*m)
      f.panel(m,g,4.63,3.02,.084,stone)
      schoolDoor(f,m,g,2.2,cream,2)
      f.box(m,g+3.01,4.88,.19,1.31,1.36,cream,true)
    }
  }
  // Two remaining faces at the junction, one exposed above the low roof.
  const west=new Face(joint,p[9],b),upper=new Face(p[2],joint,b)
  west.panel(west.length/2,bottom,west.length,top-bottom,0,cream,b.stucco)
  upper.panel(upper.length/2,low,upper.length,top-low,0,cream,b.stucco)
  return true
}}
