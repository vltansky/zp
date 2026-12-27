import type {Cell,World} from '../geography.ts'
import type {Boulder} from '../talus.ts'

// Both terrain sampling and rock placement use this axis. A shift on
// only one side would leave the wall hanging above the channel.
const mouthX=-2916,mouthZ=-1392,slope=.5
export const inlandDistance=(x:number)=>mouthX-x
export const bedZ=(inland:number)=>mouthZ+slope*inland

// Match the bed cut into the 4 m mesh by riverGrade. A steep triangle on
// its centre line can otherwise generate a full cliff across the descent.
export function inGateBed(x:number,z:number){
  const d=inlandDistance(x)
  return d>3&&d<24&&Math.abs(z-bedZ(d))<5.5
}

// Estimated depth along the cleft, signed setback, half width, crest
// adjustment and yaw offset. The two sides break at different intervals.
const ribs:readonly [number,number,number,number,number][]=[
  [5.9,-4.5,1.37,.6,-.25],[8.1,-4.1,1.24,1.1,.12],
  [10.6,-4.9,1.6,-.7,-.13],[13.3,-4.3,1.39,1.8,.28],
  [15.4,-3.8,1.1,.5,.05],[17.8,-4.7,1.62,-.45,-.19],
  [21.2,-5.1,1.52,-1.3,.14],
  [4.4,4.7,1.29,.35,.17],[6.8,4.1,1.45,-1.15,-.31],
  [9.3,4.6,1.48,.94,.23],[11.7,3.9,1.22,1.5,.04],
  [14.2,4.2,1.37,.14,-.21],[17.1,5.1,1.73,-.75,-.08],
  [19.7,4.8,1.4,-1.9,.24]
]

export function gateWalls(w:World,cell:Cell,emit:(s:Boulder)=>void){
  const left=cell.i*128,top=cell.j*128
  if(left>mouthX||left+128<=mouthX-32||top>bedZ(32)+6||top+128<=mouthZ-6)return
  for(const [d,offset,r,crest,turn] of ribs){
    const x=mouthX-d,bed=bedZ(d),z=bed+offset
    if(x<left||x>=left+128||z<top||z>=top+128)continue
    const side=Math.sign(offset),y=w.height(x,z)
    const angle=Math.atan(slope)+(side<0?Math.PI:0)+turn
    const gateBase=w.height(x,bed)-.48
    const summit=w.height(x,bed+side*7.35)+crest
    emit({x,z,y,r,angle,gateBase,height:Math.max(1.2,summit-y),shade:.98+.13*Math.sin(d*4)})
  }
}
