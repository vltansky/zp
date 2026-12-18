import {quarter19Turnouts} from './quarter19.ts'
import {isDrive,isRail} from './geography.ts'
import {closeRoads} from './paths.ts'
import type {Road} from './types.ts'

const mapped=new Map<string,string>([
  ['asphalt','asphalt'],['ground','earth'],['dirt','earth'],['unpaved','earth'],
  ['compacted','compacted'],['sand','sand'],['gravel','gravel'],['rock','gravel'],
  ['paving_stones','pavers'],['pavement_stones','pavers'],['sett','pavers'],['concrete','concrete'],
  ['concrete:plates','plates']
])

// The home and school lanes combine measured surfaces in one cross-section.
// Keep that blend and the separate bridge and railway renderers authoritative.
export function finishFor(r:Road){
  if(r.bridge)return 'bridge'
  if(isRail(r))return 'rail'
  if(closeRoads.has(r.id))return 'authored'
  const explicit=mapped.get(r.surface??'')
  if(explicit)return explicit
  if(r.surface&&r.surface!=='paved')return 'unknown'
  if(!r.surface&&r.type==='service'&&quarter19Turnouts.has(r.id))return 'compacted'
  if(!r.surface&&(r.type==='track'||r.type==='path'))return 'earth'
  return isDrive(r)?'asphalt':'walk'
}

const soft=new Set(['earth','compacted','gravel','sand'])
export const looseRoad=(r:Road)=>soft.has(finishFor(r))

export function wheelOffsets(r:Road){
  if(!isDrive(r)||r.bridge||r.w<2.6)return []
  const suggested=r.lanes??(r.w<5.6?1:Math.round(r.w/3.4))
  const lanes=Math.max(1,Math.min(8,Math.floor(r.w/2.55),Math.round(suggested)))
  const pitch=r.w/lanes,result:number[]=[]
  for(let i=0;i<lanes;i++){
    const center=(i+.5)*pitch-r.w*.5
    result.push(center-.77,center+.77)
  }
  return result
}

// Red, green and blue here are continuous ground weights, not display colours.
export function pavementInk(r:Road){
  switch(finishFor(r)){
    case 'earth':return '#210000'
    case 'compacted':return '#110e00'
    case 'gravel':return '#001b00'
    case 'sand':return '#090000'
    case 'concrete':
    case 'plates':
    case 'pavers':return '#0000eb'
    case 'asphalt':return '#00ee00'
    default:return '#0000cf'
  }
}
