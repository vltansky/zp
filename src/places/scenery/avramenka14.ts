import type {Building,Point} from '../../types.ts'

// Five stair cores on the southwest side in the archival aerial. Center
// each estimated entrance in its section. See docs/places/avramenka-14.md.
export function avramenkaDoors(b:Building):Building{
  if(b.id!==378139146||b.entrances?.length||b.p.length!==4)return b
  const [[x,z],,,[u,v]]=b.p
  if(x!==9306.58||z!==-432.72||u!==9390.7||v!==-346.23)return b
  const entrances=[.1,.3,.5,.7,.9].map((t):Point=>[x+(u-x)*t,z+(v-z)*t])
  return {...b,entrances}
}
