import type {City} from '../../types.ts'

// Two one-storey premises in the medical quarter, #330 and #333. Without
// a use, the large-building fallback promotes both to three storeys.
export const pharmacy=163553742
const branch=901653412
export function withMetalurhivServices(city:City):City{
  return {...city,buildings:city.buildings.map(b=>{
    if(b.levels!==1||b.type!=='yes')return b
    if(b.id===pharmacy)return {...b,type:'retail'}
    if(b.id===branch)return {...b,type:'commercial'}
    return b
  })}
}
