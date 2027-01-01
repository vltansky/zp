import outlines from '../data/cityDistricts.json' with {type:'json'}
import {inside} from './geography.ts'
import {tr} from './i18n.ts'
import type {DistrictCode} from './telemetryWire.ts'
import type {Point} from './types.ts'

// Administrative districts as mapped in August 2016. Their shared borders
// use the same vertices, including the line through the river.
const districts=(outlines as [number,Point[]][]).map(([id,ring])=>{
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
  return {id,ring,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...zs),bottom:Math.max(...zs)}
})

// Short names for statistics, by OpenStreetMap relation.
const codes:Record<number,DistrictCode>={2825875:'ole',2825876:'zav',2825877:'kom',2825878:'dni',2825879:'voz',2825880:'kho',2825881:'she'}

/** The district at a point, or `out` beyond all seven. */
export function districtCode(x:number,z:number):DistrictCode{
  for(const d of districts)if(x>=d.left&&x<=d.right&&z>=d.top&&z<=d.bottom&&inside(x,z,d.ring))return codes[d.id]
  return 'out'
}
export function cityDistrict(x:number,z:number){
  switch(districtCode(x,z)){
    case 'ole':return tr('Олександрівський район')
    case 'zav':return tr('Заводський район')
    case 'kom':return tr('Комунарський район')
    case 'dni':return tr('Дніпровський район')
    case 'voz':return tr('Вознесенівський район')
    case 'kho':return tr('Хортицький район')
    case 'she':return tr('Шевченківський район')
  }
}
