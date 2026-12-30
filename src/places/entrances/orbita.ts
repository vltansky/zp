import type {Staircase} from '../../entrances.ts'
import type {EntrancePlace} from '../place.ts'

export const culture=117093256,pool=117093249
// Fractions run from the second point of each mapped edge to the first.
export const foyer:Staircase={edge:1,center:.68,width:23,landing:2.1,count:8,rise:0}
export const sealed:Staircase={edge:1,center:.49,width:4.8,landing:.52,count:3,rise:0}
export const place:EntrancePlace={name:'orbita',stairs:[[culture,foyer],[pool,sealed]],toeAligned:[culture,pool]}
