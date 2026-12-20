import {annualPatch} from './flowerbeds.ts'
import {size,type Cell,type World} from './geography.ts'
import type {Batch} from './street.ts'
import type {Point} from './types.ts'

const bed:Point=[-1036.9,-1477.7]
const angle=.79
const at=(u:number,v:number):Point=>[
  bed[0]+u*Math.cos(angle)-v*Math.sin(angle),
  bed[1]+u*Math.sin(angle)+v*Math.cos(angle),
]

// The TV preview gives the painted edging and flower palette. The in-game
// footprint is an estimate kept wholly on the lawn in one streaming cell.
export function damYardsFlowers(batch:Batch,c:Cell,w:World,lod:number){
  if(lod===2||c.i!==Math.floor(bed[0]/size)||c.j!==Math.floor(bed[1]/size))return
  const curb=(u:number,v:number,width:number,depth:number,i:number)=>{
    const [x,z]=at(u,v),y=w.height(x,z)
    batch.block(x,y+.04,z,width,.17,depth,i%3===0?0x50949e:0xc6c3a2,-angle)
  }
  for(const side of [-1,1]){
    for(let i=0;i<8;i++)curb((i-3.5)*.5,side*.91,.484,.14,i)
    for(let i=0;i<3;i++)curb(side*2.01,(i-1)*.56,.14,.544,i+1)
  }
  const colors=[0xe5aa30,0xa63335,0xd95741,0xe4ba52]
  for(let i=0;i<8;i++){
    for(const [j,v] of [-.48,0,.48].entries()){
      if(lod===1&&j===1)continue
      const [x,z]=at((i-3.5)*.47+.09*Math.sin(i+j),v+.08*Math.cos(i*5+j))
      annualPatch(batch,x,w.height(x,z)+.065,z,i*1.93+j,.72+.18*Math.sin(i*3+j),
        colors[(i+2*j)%colors.length],lod===0)
    }
  }
}

// Photo 5.7 and the site plan distinguish the pale return from the
// small flowerbed. Keep this low edge on the lawn side of the existing lane.
const passportEdge:Point[]=[[-1046.9,-1455.8],[-1031.5,-1443.4],[-1026.4,-1441.2],[-1022.0,-1442.1]]
export function damYardsPassportCurb(batch:Batch,c:Cell,w:World){
  if(c.i!==-9&&c.i!==-8||c.j!==-12)return
  for(let i=1;i<passportEdge.length;i++){
    const [x,z]=passportEdge[i-1],[u,v]=passportEdge[i]
    const dx=u-x,dz=v-z,length=Math.hypot(dx,dz),count=Math.ceil(length/1.04)
    for(let j=0;j<count;j++){
      const t=(j+.5)/count,px=x+dx*t,pz=z+dz*t
      if(Math.floor(px/size)!==c.i||Math.floor(pz/size)!==c.j)continue
      batch.block(px,w.height(px,pz)+.026,pz,length/count-.016,.138,.166,
        j%4===0?0xabaa99:0xc1bba6,-Math.atan2(dz,dx))
    }
  }
}
