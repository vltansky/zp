import {BoxGeometry,Euler,Quaternion} from 'three'
import {detailFrame} from '../../detailPlay.ts'
import {frame,type MapDetail} from '../../mapDetail.ts'
import type {Batch} from '../../street.ts'
import type {Elevation} from '../../types.ts'
import {trim} from '../../vaultShelter.ts'

// June 2016, from the tram. A grey barrel vault on the left and a
// yellow frame with a shallow polygonal canopy on the right.
const sheet=new BoxGeometry()
const arch=[2.2,2.51,2.69,2.75,2.69,2.51,2.2]
const folded=[2.2,2.69,2.69,2.2]
export function waitingPair(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const yellow=r.id==='zaporizhkoks/yellow'
  const roof=yellow?folded:arch,rail=yellow?0xf3bb37:0x9b9b94
  const panel=yellow?0x846451:0x787a75
  const angle=r.angle!,at=frame(r),y=height(...r.p[0])
  const {block,ground,shadow}=detailFrame(batch,r.p[0],angle,height)
  const step=1.91/(roof.length-1)
  for(let i=1;i<roof.length;i++){
    const rise=roof[i]-roof[i-1],slope=Math.atan2(rise,step)
    const [x,z]=at(0,-.875+(i-.5)*step)
    const rotation=new Quaternion().setFromEuler(new Euler(-slope,-angle,0,'YXZ'))
    batch.stamp(sheet,trim,x,y+(roof[i]+roof[i-1])/2,z,4.42,.065,Math.hypot(step,rise)+.03,rotation,panel)
  }
  // The folded panels share their footprint with the other closed
  // shelters on Diahonalna. The transit pass supplies the bench.
  block([0,1.29,-.8],4.23,1.83,.055,panel)
  block([0,2.2,.955],4.42,.075,.075,rail)
  for(const s of [-1,1]){
    block([s*2.11,1.29,.08],.055,1.83,1.72,panel)
    for(const v of [-.8,.94]){
      const base=ground(s*2.11,v)
      block([s*2.11,(base+2.2)/2,v],.075,2.2-base,.075,rail)
    }
    const base=ground(s*1.93,-.59)
    block([s*1.93,(2.54+base)/2,-.59],.071,2.54-base,.071,rail)
    if(yellow&&lod<2){
      block([s*1.34,.72,-.65],.068,.64,.069,rail)
      block([s*1.05,2.46,.71],.064,.76,.067,rail)
    }
    if(lod<2){
      block([s*.77,1.41,-.75],.06,2.22,.06,rail)
      block([s*2.06,1.29,.08],.06,2.78,.06,rail)
      block([s*2.06,.4,.08],.06,.06,1.81,rail)
    }
  }
  if(lod<2)block([0,.4,-.75],4.21,.064,.06,rail)
  if(yellow&&lod<2){
    block([0,.81,-.61],2.75,.35,.06,0x378a86)
    block([0,1,-.61],2.78,.046,.065,rail)
  }
  shadow(0,.08,4.42,1.91)
}
