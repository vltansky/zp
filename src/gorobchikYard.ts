import {Euler,Quaternion} from 'three'
import {enamel,stopSheet} from './canopySheet.ts'
import {detailFrame} from './detailPlay.ts'
import {size,type Cell,type World} from './geography.ts'
import {annualPatch} from './flowerbeds.ts'
import type {Batch,Blocker} from './street.ts'
import type {Point} from './types.ts'
import {gorobchikCourt,gorobchikShelter} from './gorobchikPlan.ts'

const marking=(u:number,v:number):Point=>[1901.4+.78*u-.626*v,1209.7+.626*u+.78*v]
const beds:Point[]=[[1895.4,1199],[1909.8,1217.4]]
function shelter(w:World,batch:Batch,lod:number,blocks:Blocker[]){
  const {p:[x,z],p,yaw,length,depth,eave,rise}=gorobchikShelter
  const {block,ground,rod}=detailFrame(batch,p,yaw,w.height)
  const c=Math.cos(yaw),s=Math.sin(yaw),half=depth/2
  const roofY=w.height(x,z)+eave+rise/2,roofDepth=Math.hypot(half,rise)
  const beam=0x6a715d
  for(const side of [-1,1]){
    const v=side*half/2
    const tilt=new Quaternion().setFromEuler(new Euler(side*Math.atan2(rise,half),-yaw,0,'YXZ'))
    batch.stamp(stopSheet,enamel,x-v*s,roofY,z+v*c,length,.048,roofDepth,tilt,side<0?0x72685e:0x8f9592)
    for(const u of [-length/2+.22,length/2-.22]){
      const d=side*(half-.21),foot=ground(u,d)-.04
      rod([u,foot,d],[u,eave+.02,d],.10,beam)
      blocks.push([x+u*c-d*s,z+u*s+d*c,.09])
    }
    if(lod<2)block([0,eave,side*(half-.1)],length-.12,.10,.078,beam)
  }
}

export function gorobchikYard(w:World,c:Cell,batch:Batch,blocks:Blocker[],lod:number){
  if(c.j!==9||!w.campus.courts.includes(gorobchikCourt))return
  if(c.i===Math.floor(gorobchikShelter.p[0]/size))shelter(w,batch,lod,blocks)
  if(lod===2||c.i!==14)return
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
