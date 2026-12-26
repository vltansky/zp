import {walkFloor,walkSteps} from './places/entrances/dkWalk.ts'
import type {Elevation,Point} from './types.ts'
import type {Blocker} from './streetBatch.ts'

export const dkApron:Point[]=[[351,82],[382,77],[417,103],[407,135],[397,135],[394,121]]
export const dkWalk:Point[]=[[395,134],[404,131],[448,161],[451,166],[443,170]]
// Local axes follow the short wall of way 52501586. Both the walking
// surface and the masonry use the outer edge of each tread.
const u=34.11/Math.hypot(34.11,26),v=26/Math.hypot(34.11,26)
export const sideSteps={center:7,width:5.8,edges:[3.6,3.22,2.84,2.46,2.08],rise:.145}
export const stepBase=(height:Elevation)=>height(385.27,85.75)
const angle=Math.atan2(18,6),c=Math.cos(angle),s=Math.sin(angle)
const point=(t:number,d:number):Point=>[404+t*c+d*s,134-t*s+d*c]
const porchHeight=(height:Elevation)=>height(...point(-.76,-.88))+.32
export function dkGrade(x:number,z:number,height:Elevation,y:number){
  if(x>=400&&x<=415&&z>=133&&z<=148)y=walkFloor(x,z,height,y)
  if(x>=401&&x<=411&&z>=115&&z<=136){
    const t=(x-404)*c-(z-134)*s,d=(x-404)*s+(z-134)*c
    if(d>=-1.76&&d<=0&&t>=-.76&&t<=19)return porchHeight(height)-(t<-.38?.16:0)
  }
  if(x<382||x>391||z<81||z>89)return y
  const dx=x-381.88,dz=z-78.65,d=dz*u-dx*v
  const {center,width,edges,rise}=sideSteps
  if(d<0||d>edges[0]||Math.abs(dx*u+dz*v-center)>width/2)return y
  return Math.max(y,stepBase(height)+edges.filter(edge=>d<=edge).length*rise)
}

type Local=(x:number,z:number,pad?:number)=>boolean
type Part=(x:number,y:number,z:number,w:number,h:number,d:number,color:number,angle:number,pitch?:number)=>void

export function dkYard(height:Elevation,local:Local,part:Part,blocks:Blocker[],lod:number){
  // Duplicate collision at the 128 m seam, but give each visible part one owner.
  const post=(x:number,z:number,r:number,fence?:number)=>{
    if(local(x,z,r+1.5))blocks.push([x,z,r,undefined,undefined,fence])
  }
  function line(a:Point,b:Point,r:number,fence?:number){
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.39)
    for(let i=0;i<=n;i++)post(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,r,fence)
  }
  function sheets(a:Point,b:Point){
    line(a,b,.09,2.12)
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),angle=-Math.atan2(dz,dx)
    const n=Math.ceil(length/1.72),w=length/n
    for(let i=0;i<n;i++){
      const x=a[0]+dx*(i+.5)/n,z=a[1]+dz*(i+.5)/n
      if(!local(x,z))continue
      const y=height(x,z),h=2.08+.04*Math.sin(5*i)
      const pitch=Math.atan2(height(x+dx/n/2,z+dz/n/2)-height(x-dx/n/2,z-dz/n/2),w)
      const tint=[0x979b99,0x898e8d,0x929795,0xa2a49f][i%4]
      part(x,y+h/2-.1,z,w+.025,h,.064,tint,angle,pitch)
      if(lod===2)continue
      part(x-dx/n/2,y+.94,z-dz/n/2,.062,2.1,.106,0x646769,angle)
      if(!lod)for(let k=0;k<11;k++){
        const t=(k-5)/11
        part(x+dx/n*t,y+h/2-.1+t*w*Math.tan(pitch),z+dz/n*t,.077,h,.114,tint,angle,pitch)
      }
    }
  }
  // The entire flight belongs to the page south of the service porch.
  if(local(411,145))walkSteps(height,part,lod)
  sheets([404,134],[446,163])
  // The service enclosure turns away from the path at the circular bed.
  // Follow the estimated tree line only up to the end of the visible run.
  sheets([446,163],[445,149])
  sheets([445,149],[460,135])
  sheets([460,135],[477,125])
  sheets([477,125],[483,119])
  sheets([483,119],[484,103])
  sheets([416,105],[410,116])
  // A covered service porch runs along the western face of the booth.
  const base=porchHeight(height)-.22
  const piece=(t:number,d:number,y:number,w:number,h:number,depth:number,color:number)=>{
    const [x,z]=point(t,d)
    if(local(x,z))part(x,base+y,z,w,h,depth,color,angle)
  }
  for(const d of [0,3])line(point(0,d),point(19,d),.12)
  for(const t of [0,19])line(point(t,0),point(t,3),.12)
  piece(9.5,1.5,1.02,19,3.76,3,0xb6b3a7)
  piece(9.5,.65,2.98,19.6,.17,5.24,0x77756c)
  piece(9.5,-.88,-.31,19,1.06,1.76,0x87837d)
  piece(-.19,-.88,.04,.38,.36,1.76,0x9c9990)
  piece(-.57,-.88,-.04,.38,.2,1.76,0x85827b)
  line(point(19,-1.7),point(19,0),.09)
  for(let t=0;t<=19;t+=2.375){
    piece(t,-1.65,1.55,.09,2.83,.09,0x514d46)
    post(...point(t,-1.65),.06)
    if(lod<2&&t<19){
      piece(t+1.18,-.03,1.59,1.75,1.32,.08,0x514e46)
      piece(t+1.18,-.085,1.59,1.58,1.18,.04,0x394548)
      piece(t+1.18,-.12,1.59,.055,1.24,.06,0xbabab0)
    }
  }
  piece(9.5,-1.72,.95,19,.055,.055,0x575852)
  line(point(0,-1.7),point(19,-1.7),.05)
  if(!lod)for(let i=0;i<95;i++)piece(.1+i*.2,-1.72,.59,.025,.73,.025,0x6b6b65)
  for(let i=0;i<6;i++){
    const x=371+i*3.16,z=95+i*2.55,y=height(x,z)
    post(x,z,.52)
    if(!local(x,z))continue
    part(x,y+.19,z,.91,.44,.86,0x868279,-.68)
    part(x,y+.45,z,1.12,.16,1.02,0xb0ab9c,-.68)
    part(x,y+.54,z,.92,.04,.82,0x524531,-.68)
    if(!lod)for(let j=-1;j<2;j++)part(x+j*.22,y+.6,z+j*.16,.29,.18,.31,0x687237,-.68)
  }
  // Keep the barrier inside the drive mouth, clear of Parkova and its sidewalk.
  line([390,111],[397,116],.11)
  const a=-Math.atan2(5,7)
  for(let i=0;i<9;i++){
    const t=(i+.5)/9,x=390+t*7,z=111+t*5
    if(local(x,z))part(x,height(x,z)+.91,z,.97,.14,.11,i%2?0xf4efe1:0xc73522,a)
  }
  for(const [x,z] of [[390,111],[397,116]]){
    post(x,z,.22)
    if(local(x,z))part(x,height(x,z)+.53,z,.42,1.06,.4,0xcd4822,a)
  }
}
