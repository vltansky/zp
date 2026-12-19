import {coveredHallId} from '../../bazaarGrounds.ts'
import type {Staircase} from '../../entrances.ts'
import type {EntrancePlace} from '../place.ts'

// Main door of the covered hall on the street end (raw edge 3, facing
// Nezalezhnoi Ukrainy). UNIAN 2020 photos show six steps across the
// portico. Width and rise are estimated from the photos, not measured.
export const krytyiStair:Staircase={edge:3,center:.5,width:14,landing:2.4,count:6,rise:.9}

export const place:EntrancePlace={name:'krytyi-rynok',stairs:[[coveredHallId,krytyiStair]]}
