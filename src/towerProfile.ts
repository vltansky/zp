import type {Tower} from './aprilPlan.ts'

// Independent image fits at the two cornices share a single lantern base.
// Keep the roof slope and the night washes on the same vertical datums.
export const drumBase=31.95
export const storeyHeight=(tower:Tower)=>tower.number==='214'?3.49:3.43
export const lanternHeight=(north:boolean)=>north?6.357:6.55
