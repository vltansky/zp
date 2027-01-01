import type {Start} from './lobby.ts'

/** Two starts of one key put the player on the same spot. */
export const sameStart=(a:Start,b:Start)=>spotOf(a)===spotOf(b)
const spotOf=({at,own,last}:Start)=>JSON.stringify([at?.p,own,last&&[last.p,last.yaw,last.foot]])
