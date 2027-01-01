import outlines from '../data/cityDistricts.json' with {type:'json'}
import {inside} from './geography.ts'
import {tr} from './i18n.ts'
import type {Point} from './types.ts'

// Administrative districts as mapped in August 2016. Their shared borders
// use the same vertices, including the line through the river.
const districts=(outlines as [number,Point[]][]).map(([id,ring])=>{
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
  return {id,ring,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...zs),bottom:Math.max(...zs)}
})

export function cityDistrict(x:number,z:number){
  for(const d of districts){
    if(x<d.left||x>d.right||z<d.top||z>d.bottom||!inside(x,z,d.ring))continue
    switch(d.id){
      case 2825875:return tr('Олександрівський район')
      case 2825876:return tr('Заводський район')
      case 2825877:return tr('Комунарський район')
      case 2825878:return tr('Дніпровський район')
      case 2825879:return tr('Вознесенівський район')
      case 2825880:return tr('Хортицький район')
      case 2825881:return tr('Шевченківський район')
    }
  }
}
