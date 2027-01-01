import {peremohyRidges} from './peremohyRidges.ts'
import type {World} from './geography.ts'
import {buildingStyle} from './buildingStyle.ts'
import list from '../data/unevenRoofs.json' with {type:'json'}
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
  const tall=levels*rise+(small?style.levels<2?.2:.14:.66)
  // Keep the conservative allowance for roof equipment even on flat
  // buildings without a landing deck. Only the aerial mesh loses its ridge.
  const allowRidge=(!b.roof&&peremohyRidges.has(b.id))||b.p.length>=4&&levels<4&&!flat&&!small&&!hall&&!stall&&footprint(b).area<900
  const pitched=b.roof!=='flat'&&allowRidge
  return {base:low,eaves:base+tall,top:base+Math.max(tall+(allowRidge?3.2:levels>4?2.6:1),b.height??0),pitched,style}
}

// Buildings whose drawn roof is not one level slab at the eaves: towers, tiers,
// raised halls, courts. Found by comparing every wide enough roof with its mesh
// (docs/craft.md). qa/craftLanding.spec.ts repeats the comparison on a sample.
const uneven=new Set(list)
// Height of a roof that a helicopter or a person can stand on, if it has one.
export function roofDeck(b:Building,{eaves,style}:RoofTop){
  if(!b.roof&&peremohyRidges.has(b.id))return
  if(style.profile||style.heritage||style.compact||b.roof&&b.roof!=='flat'||uneven.has(b.id))return
  if(b.roof==='flat'||style.flat||style.small||style.levels>=5||b.p.length!==4)return eaves
}
