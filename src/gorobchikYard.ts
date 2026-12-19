import {annualPatch} from './flowerbeds.ts'
import type {Cell,World} from './geography.ts'
import type {Batch} from './street.ts'
import type {Point} from './types.ts'
import {gorobchikCourt} from './gorobchikPlan.ts'

const marking=(u:number,v:number):Point=>[1901.4+.78*u-.626*v,1209.7+.626*u+.78*v]
const beds:Point[]=[[1895.4,1199],[1909.8,1217.4]]
export function gorobchikYard(w:World,c:Cell,batch:Batch,lod:number){
  if(lod===2||c.i!==14||c.j!==9||!w.campus.courts.includes(gorobchikCourt))return
  const stripe=(a:Point,b:Point,width:number,color:number)=>{
    batch.rod(a[0],w.height(...a)+.035,a[1],b[0],w.height(...b)+.035,b[1],.018,color,width)
  }
  const track=0xb9a9a3
  for(const edge of [-2.34,2.34])stripe(marking(-4.3,edge),marking(5,edge),.085,track)
  for(const end of [-4.3,5])stripe(marking(end,-2.34),marking(end,2.34),.085,track)
  for(let k=0;k<5;k++){
    const center=k*.72-1.25
    const col=[0xbe934e,0x628496,0xa3675d][k%3]
    for(let i=0;i<12;i++){
      const at=(j:number)=>marking(center+.275*Math.cos(j*Math.PI/6),.275*Math.sin(j*Math.PI/6))
      stripe(at(i),at(i+1),.053,col)
    }
  }
  for(const [x,z] of beds){
    for(let i=-2;i<=2;i++){
      const p:Point=[x+.43*i,z+.25*i]
      annualPatch(batch,p[0],w.height(...p),p[1],i*.7,.53,i%2?0xefb653:0xe5d8b5,lod===0)
    }
  }
}
