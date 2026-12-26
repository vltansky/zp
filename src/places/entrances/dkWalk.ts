import type {Elevation} from '../../types.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={name:'dk-walk',stairs:[
  [52501586,{edge:0,center:.5,width:96,landing:3.1,count:13,rise:1.54}],
]}

// The owner remembers stairs beside the sheets. Estimate the landing and
// three drops from the grade along way 556890873, keeping the verge open.
const x=397.2,z=134.67,length=Math.hypot(45.34,33.42)
const u=45.34/length,v=33.42/length,angle=-Math.atan2(v,u)
const start=6.5,edge=17,run=.45,rise=.126,end=edge+3*run
const offset=-1.65,width=5.7
const landing=(height:Elevation)=>height(x+start*u,z+start*v)+.034

export function walkFloor(x0:number,z0:number,height:Elevation,y:number){
  const dx=x0-x,dz=z0-z,t=dx*u+dz*v
  if(t<start-1e-7||t>=end-1e-7||Math.abs(dz*u-dx*v-offset)>width/2+1e-7)return y
  const drops=t<edge-1e-7?0:1+Math.floor((t-edge+1e-7)/run)
  return Math.max(y,landing(height)-drops*rise)
}

type Part=(x:number,y:number,z:number,w:number,h:number,d:number,color:number,angle:number)=>void
export function walkSteps(height:Elevation,part:Part,lod:number){
  const top=landing(height)
  function slab(t:number,y:number,d:number,w:number,h:number,depth:number,color:number){
    part(x+u*t-v*d,y-h/2,z+v*t+u*d,w,h,depth,color,angle)
  }
  // The upper paving runs into the slope. Use the same top for feet and slabs.
  for(let i=0;i<=3;i++){
    const y=top-i*rise,a=i?edge+(i-1)*run:start,b=i?edge+i*run:edge
    slab((a+b)/2,y,offset,b-a,.56,width,i?0x908d86:0x898780)
    if(i<3)slab(b-.043,y+.003,offset,.09,.063,width+.016,0xbdb7aa)
    if(lod===2)continue
    for(const side of [-1,1])slab((a+b)/2,y+.006,offset+side*(width/2-.07),b-a,.095,.14,0xa5a198)
    if(!i)for(let j=1;j<8;j++)slab(a+1.5*j,y+.003,offset,.018,.012,width-.28,0x686660)
    if(!lod)for(let j=-2;j<=2;j++)slab((a+b)/2,y+.002,offset+j*1.02,b-a,.01,.014,0x75716b)
  }
}
