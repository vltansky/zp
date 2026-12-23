import type {World} from './geography.ts'
import {buildingStyle} from './buildingStyle.ts'
import {footprint} from './massing.ts'
import type {Building} from './types.ts'

// Base, eaves and highest point of a building, for flight clearance and the
// aerial city. Heights repeat the street model. The pitched part and the
// margin for lift rooms and vents are estimates.
export type RoofTop={base:number;eaves:number;top:number;pitched:boolean;style:ReturnType<typeof buildingStyle>}
export function roofTop(w:Pick<World,'height'>,b:Building):RoofTop{
  const style=buildingStyle(b)
  let base=0,low=Infinity
  for(const [x,z] of b.p){const y=w.height(x,z);base+=y/b.p.length;low=Math.min(low,y)}
  const {levels,rise,flat,small,hall,stall}=style
  const tall=levels*rise+(style.levels<2&&small?.2:.66)
  const pitched=b.p.length>=4&&levels<4&&!flat&&!small&&!hall&&!stall&&footprint(b).area<900
  return {base:low,eaves:base+tall,top:base+Math.max(tall+(pitched?3.2:levels>4?2.6:1),b.height??0),pitched,style}
}
