import {detailFrame} from '../../detailPlay.ts'
import type {MapDetail} from '../../mapDetail.ts'
import type {Batch} from '../../street.ts'
import type {Elevation} from '../../types.ts'

// Two blue shelters on Diahonalna. The transit pass owns their seats.
// The open rear rails meet the standard shelter posts and bench footprint.
export function blueFrame(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const {block,ground,rod,shadow}=detailFrame(batch,r.p[0],r.angle??0,height)
  const blue=0x37668a,dark=0x23435b
  block([0,2.67,.08],4.42,.14,1.91,dark)
  block([0,2.19,-.59],3.9,.78,.07,blue)
  block([0,.32,-.59],3.9,.57,.07,blue)
  for(const x of [-1.93,1.93]){
    const h=ground(x,-.59)
    block([x,(2.62+h)/2,-.59],.105,2.62-h,.11,blue)
    rod([x,.1,-.59],[x,2.61,.51],.065,blue)
  }
  shadow(0,.08,4.42,1.91)
  if(lod===2)return
  for(const x of [-.94,0,.94])block([x,1.22,-.59],.04,1.43,.06,blue)
  for(const y of [.85,1.82])block([0,y,-.59],3.9,.061,.094,blue)
  block([0,2.57,.99],4.42,.09,.08,blue)
}
