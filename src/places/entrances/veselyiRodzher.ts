import {gap,onTerrace,terrace,terraceDeck,terraceId,terraceRails,terraceRoof,terraceTables} from '../shore/plan.ts'
import type {EntrancePlace,Interior} from '../place.ts'

// The deck over the beach is open from the square and from the pier side.
const deck=():Interior=>({
  shelters:[{corners:terrace,floor:terraceDeck,roof:terraceRoof}],
  floor:(x,z)=>onTerrace(x,z)?terraceDeck:undefined,
  ceiling:(x,z)=>onTerrace(x,z)?terraceRoof:undefined,
  // Cars stay out: the slab stands above the falling ground.
  blocked:(x,z,r)=>r>.8&&onTerrace(x,z)||terraceRails.some(([p,q])=>gap(x,z,p,q)<r+.1)||
    terraceTables.some(([u,v])=>Math.hypot(x-u,z-v)<r+.72)
})
export const place:EntrancePlace={name:'veselyi-rodzher',interiors:[[terraceId,deck]]}
