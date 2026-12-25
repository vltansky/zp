import {annualPatch} from './flowerbeds.ts'
import {drawBench} from './benches.ts'
import {undergrowth} from './canopy.ts'
import {leaves} from './foliage.ts'
import {detailFrame} from './detailPlay.ts'
import {bedAt,doorEnd,garden,gardenAngle,lobes,summerhouse,summerhouseHalf} from './places/scenery/pravdyYards.ts'
import {size,type Cell,type World} from './geography.ts'
import type {Batch,Blocker} from './street.ts'
import type {Point} from './types.ts'

const lime=0xe2ded0,steel=0x7d8f86,sheet=0xb7b4aa
// Shrubs stand in loose rows between the door and the lane.
const shrubs:Point[]=[[67.5,-227],[72.5,-226.4],[77.6,-223],[70.2,-236.5],[73.6,-236],[77.4,-232.4],[82,-228.6],[85,-231],
  [77.4,-240.4],[81.5,-238],[88.4,-234.6],[92,-238.4],[73.6,-206.8],[81.4,-206.6]]
// Red in the middle, then orange and a white edge, repeated in every lobe.
const rings:[scale:number,count:number,colour:number][]=[[.2,5,0xb8293a],[.45,11,0xc23340],[.66,17,0xe8902f],[.84,24,0xeeeadb]]

function bed(w:World,batch:Batch,blocks:Blocker[],lod:number){
  const edge=lobes(1)
  for(const [i,a] of edge.entries()){
    if(lod===2&&i%2)continue
    const b=edge[(i+(lod===2?2:1))%edge.length],x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
    batch.block(x,w.height(x,z)+.07,z,Math.hypot(b[0]-a[0],b[1]-a[1])+.05,.3,.15,lime,-Math.atan2(b[1]-a[1],b[0]-a[0]))
    if(lod===2||i%2)blocks.push([x,z,.3,undefined,undefined,.22])
  }
  if(lod===2)return
  for(const [scale,count,colour] of rings)for(let i=0;i<count;i++){
    const ring=lobes(scale),[x,z]=ring[Math.floor(i*32/count)]
    annualPatch(batch,x,w.height(x,z)+.05,z,i*1.3,.8+(i%3)*.12,colour,!lod)
  }
}

function house(w:World,batch:Batch,blocks:Blocker[],lod:number){
  const {block,rod,ground,shadow}=detailFrame(batch,summerhouse,gardenAngle,w.height),h=summerhouseHalf
  const floor=Math.max(...[-h,h].flatMap(u=>[-h,h].map(v=>ground(u,v))))+.08,eave=floor+2.35,c=Math.cos(gardenAngle),s=Math.sin(gardenAngle)
  block([0,floor-.2,0],2*h+.3,.4,2*h+.3,0xa7a196)
  for(const u of [-h,h])for(const v of [-h,h]){
    rod([u,floor,v],[u,eave,v],.11,steel)
    blocks.push([summerhouse[0]+u*c-v*s,summerhouse[1]+u*s+v*c,.12])
  }
  // Low hipped sheet roof in shrinking courses.
  const courses=lod===2?3:6
  for(let i=0;i<courses;i++){
    const span=(2*h+.9)*(1-i/courses)
    block([0,eave+.06+i*1.05/courses,0],span,1.05/courses+.02,span,i%2?0xaeaba1:sheet)
  }
  if(lod===2)return
  shadow(0,0,2*h+1.4)
  // Rails and benches on three sides. The walk comes in from the bed.
  const sides:[number,number,number,number][]=[[-h,-h,h,-h],[h,-h,h,h],[-h,h,h,h]]
  for(const [u,v,p,q] of sides){
    const x=(u+p)/2,z=(v+q)/2,along=v===q,inner=.34
    for(const y of [.45,.92])rod([u,floor+y,v],[p,floor+y,q],.045,steel)
    for(let k=1;k<9;k++)if(!lod)rod([u+(p-u)*k/9,floor+.1,v+(q-v)*k/9],[u+(p-u)*k/9,floor+.92,v+(q-v)*k/9],.022,steel)
    block([along?x:x-Math.sign(x)*inner,floor+.43,along?z-Math.sign(z)*inner:z],along?2*h-.5:.4,.06,along?.4:2*h-.5,0x8a5b3c)
    for(let k=-2;k<=2;k++){
      const a=along?k*h/2.2:x,b=along?z:k*h/2.2
      blocks.push([summerhouse[0]+a*c-b*s,summerhouse[1]+a*s+b*c,.28])
    }
  }
}

export function centreGarden(w:World,c:Cell,batch:Batch,blocks:Blocker[],lod:number){
  const own=([x,z]:Point)=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j
  if(own(bedAt))bed(w,batch,blocks,lod)
  if(own(summerhouse))house(w,batch,blocks,lod)
  if(lod===2)return
  for(const p of shrubs)if(own(p))undergrowth(batch,w,leaves,[p[0],p[1],13,9],!lod)
  for(const [u,v] of [[-1.8,4.9],[1.8,-4.9],[6.4,1.5],[6.4,-1.5]]){
    const p=garden(u,v),turn=Math.sign(v)
    // Each seat faces the bed or the walk it stands on.
    const facing=Math.atan2(turn*Math.sin(gardenAngle),-turn*Math.cos(gardenAngle))
    if(own(p))drawBench(batch,w,lod,blocks,p,facing,()=>false,{seats:4,backrest:true},Math.round(u*10+v*7)+90)
  }
  // Annuals follow both sides of the walk from the door.
  const [u0,v0]=doorEnd,[u1,v1]=garden(-3.9,0),length=Math.hypot(u1-u0,v1-v0),du=(u1-u0)/length,dv=(v1-v0)/length
  for(let i=1;i*.75<length-1.5;i++)for(const side of [-1.25,1.25]){
    const x=u0+du*i*.75-dv*side,z=v0+dv*i*.75+du*side
    if(own([x,z]))annualPatch(batch,x,w.height(x,z),z,i*2,.62,i%2?0xe8b23a:0xd9583e,!lod)
  }
}
