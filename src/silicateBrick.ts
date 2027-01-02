// Mappers write silicate brick as plain dark grey. The masonry texture then
// darkens it again, and the block comes out near black.
import type {Building} from './types.ts'

const silicate='#bdb9b0'

/** Lift dark neutral brick in place. Only towns call this: home paint is surveyed. */
export function markSilicateBrick(buildings:readonly Building[]){
  for(const b of buildings){
    if(b.material!=='brick'||!b.colour||!/^#[0-9a-f]{6}$/i.test(b.colour))continue
    const rgb=[1,3,5].map(i=>parseInt(b.colour!.slice(i,i+2),16))
    if(Math.max(...rgb)<0x99&&Math.max(...rgb)-Math.min(...rgb)<0x18)b.colour=silicate
  }
}
