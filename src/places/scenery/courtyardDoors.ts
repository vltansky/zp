import type {Building,Point} from '../../types.ts'

// The access drive and roof cores identify the courtyard wall. Estimate
// one threshold per section only while the map has no door coordinates.
// See docs/places/avramenka-14.md and docs/places/dniprovski-porohy-25.md.
export function courtyardDoors(b:Building):Building{
  if((b.id!==378139146&&b.id!==154159409)||b.entrances?.length||b.p.length!==4)return b
  const avramenka=b.id===378139146
  const [x,z]=b.p[avramenka?0:3],[u,v]=b.p[avramenka?3:2]
  if(avramenka){
    if(x!==9306.58||z!==-432.72||u!==9390.7||v!==-346.23)return b
  }else if(x!==-2564.71||z!==-4816.67||u!==-2459.38||v!==-4967.23)return b
  const length=avramenka?5:7
  const entrances=Array.from({length},(_,i):Point=>{
    const t=(i+.5)/length
    return [x+(u-x)*t,z+(v-z)*t]
  })
  return {...b,entrances}
}
