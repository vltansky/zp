import type {City} from '../../types.ts'

// A shop node alone need not occupy an entire building. Supply the use
// only for verified single-storey premises that massing treats as slabs.
export const pharmacy=163553742
const uses=new Map<number,string>([
  [pharmacy,'retail'], // Metalurhiv 7, #333
  [901653412,'commercial'], // Verkhnia 7, #330
  [390550163,'retail'], // Avtozavodska 4, pharmacy wing
  [200241838,'retail'] // Sorochynska 9, see docs/places/chain-shops.md
])
export function withSingleStoreyServices(city:City):City{
  return {...city,buildings:city.buildings.map(b=>{
    if(b.levels!==1||b.type!=='yes')return b
    const type=uses.get(b.id)
    return type?{...b,type}:b
  })}
}
