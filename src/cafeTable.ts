import type {Point} from './types.ts'

export const cushion=.495,tableTop=.786,coasterTop=tableTop+.0021
type Chair={
  u:number;v:number;y:number;yaw:number
  cup:Point;napkin:Point
  // Outward direction of a rim in the clink ring, in frontage coordinates.
  outward:Point
}
export type TablePlan={style?:'tavern';chairs:Chair[];supports:number[];width:number;depth:number}

// Local yaw zero looks towards -v. The order also defines network indices.
export const pair:TablePlan={
  supports:[0],width:.83,depth:.83,
  chairs:[-1,1].map(side=>({
    u:side*.68,v:0,y:cushion,yaw:-side*Math.PI/2,
    cup:[side*.21,-side*.14],napkin:[side*.22,side*.08],outward:[side,0]
  }))
}

// Keep continuous canopies over both table positions and the door aisle.
export function terraceCenters(center:number,door:number){
  return [Math.min(center-2.18,door-1.74),Math.max(center+2.18,door+1.74)] as const
}
