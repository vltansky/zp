// Fences a person can get over with their hands. The Sich palisade and the
// 3.8 m football cages stay out of reach, and so do bridge rails: those are
// deck guards and never ask this.
export const climbReach=2.6
// Passed to a collision test that should see through climbable fences. It
// collects the height of the tallest one met, above its own ground.
export type Climb={top:number;play?:import('./playClimb.ts').PlayProbe}
export function climbs(climb:Climb|undefined,height:number|undefined){
  if(!climb||climb.play||!height||height>climbReach)return false
  if(height>climb.top)climb.top=height
  return true
}

// One way over, found before the feet leave the ground: from (x,z) along
// (u,v) for `length` metres, with the top edge at `top`.
export type Vault={x:number;z:number;u:number;v:number;length:number;top:number;done:number;pace:number;landing?:boolean}
// The knees come up on top, so the hips and the eye pass low over the edge: the
// standing height stays this far below it.
export const tuck=.36
// Hauling yourself up is slower than swinging over.
export const haul=2.7
