import {sobornyiSection} from './places/terrain/sobornyiRoad.ts'
import {quarter19Turnouts} from './quarter19.ts'
import {isDrive,isRail,random} from './geography.ts'
import {closeRoads} from './paths.ts'
import type {Road} from './types.ts'

const mapped=new Map<string,string>([
  ['asphalt','asphalt'],['ground','earth'],['dirt','earth'],['unpaved','earth'],
  ['compacted','compacted'],['sand','sand'],['gravel','gravel'],['rock','gravel'],
  ['paving_stones','pavers'],['pavement_stones','pavers'],['sett','pavers'],['concrete','concrete'],
  ['concrete:plates','plates'],['concrete:lanes','concrete'],['fine_gravel','gravel'],
  ['pebblestone','gravel'],['grass','earth'],['earth','earth'],['dirt/sand','sand']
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

// Select a treatment only after checking the mapped material. Never turn a
// surveyed footway, bridge, gravel track or hand-built street into a road.
export function asphaltProfile(r:Road,finish=finishFor(r)){
  if(finish!=='asphalt'||r.footway||!isDrive(r))return
  if(sobornyiSection(r))return 'avenue'
  if(r.type==='service'&&r.w<5.4)return 'yard'
  if(r.type==='trunk'||r.type==='primary'||r.type==='secondary')return 'arterial'
  return 'local'
}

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

type Repair={kind:'rut'|'cut'|'edge';x:number;z:number;angle:number;length:number;width:number;seed:number;offset:number}

// Inferred wear only. Keep narrow service drives on their existing yard
// treatment. Walk the entire way before culling decals against a page so
// bends, tile boundaries and streaming order cannot reset the spacing.
export function asphaltRepairs(r:Road,visit:(repair:Repair)=>void){
  if(r.w<3||r.footway||!isDrive(r)||finishFor(r)!=='asphalt'||(r.type==='service'&&r.w<5.4))return
  const wheels=wheelOffsets(r),roll=random(Math.imul(r.id,0x9e3779b1))
  const margin=r.w/2-.32
  let next=4+roll()*14
  for(let i=1;i<r.p.length;i++){
    const [x,z]=r.p[i-1],[a,b]=r.p[i],dx=a-x,dz=b-z,len=Math.hypot(dx,dz)
    for(;next<len;next+=13+roll()*25){
      const choice=roll(),kind=choice<.17?'cut':choice<.48?'edge':'rut'
      const length=kind==='cut'?.68+roll()*.7:kind==='edge'?2+roll()*4:1.2+roll()*2.6
      // Leave room for the tar seam on both ends, even beside a hairpin.
      if(Math.min(next,len-next)<length/2+.15)continue
      // Leave a filled core between sealed edges even when mobile scales
      // the 130 m near mask down to 256 texels (just under 2 texels/m).
      const width=kind==='cut'?2*margin:kind==='edge'?.64+.52*roll():1.18+.64*roll()
      const limit=margin-width/2
      const wheel=wheels[Math.floor(roll()*wheels.length)]
      const offset=kind==='cut'?0:kind==='edge'?Math.sign(wheel)*limit:Math.max(-limit,Math.min(limit,wheel))
      visit({kind,x:x+(dx*next-dz*offset)/len,z:z+(dz*next+dx*offset)/len,
        angle:Math.atan2(dz,dx),length,width,offset,seed:Math.floor(roll()*0x100000000)})
    }
    next-=len
  }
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
    case 'asphalt':{
      // Denser binder leaves less exposed soil in the ground mix. The
      // shader also uses this continuous weight to soften generic stains.
      const profile=asphaltProfile(r,'asphalt')
      return profile==='avenue'?'#00ff00':profile==='arterial'?'#00f700':profile==='yard'?'#00d700':'#00ee00'
    }
    default:return '#0000cf'
  }
}
