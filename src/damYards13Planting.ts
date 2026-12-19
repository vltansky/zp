import {annualPatch} from './flowerbeds.ts'
import {size} from './grid.ts'
import {damYards13Point} from './damYards13Court.ts'
import type {Cell,World} from './geography.ts'
import type {Batch} from './street.ts'

const [x,z]=damYards13Point(0,0),[endX,endZ]=damYards13Point(1,0)
const angle=-Math.atan2(endZ-z,endX-x)

// Match the low concrete edge in the photo near the hood. The short run
// ends inside the garden, keeping the surveyed parallel road unobstructed.
export function damYards13Edging(batch:Batch,c:Cell,w:World,lod:number){
  if(lod>1)return
  for(let i=0;i<16;i++){
    const [x,z]=damYards13Point(3.8+i*.9,3.55)
    if(Math.floor(x/size)!==c.i||Math.floor(z/size)!==c.j)continue
    batch.block(x,w.height(x,z)+.035,z,.883,.132,.16,i%3===0?0x8f8b80:0xa39f94,angle)
  }
  // Yellow flowers are visible above the edge in the photo. The size of
  // the patch is approximate and stays clear of the slab and the road.
  for(let i=0;i<6;i++){
    const [x,z]=damYards13Point(7.4+i*.56,4.14+i%2*.32)
    if(Math.floor(x/size)!==c.i||Math.floor(z/size)!==c.j)continue
    annualPatch(batch,x,w.height(x,z),z,i*1.71,.63,0xd5b442,!lod)
  }
}
