// The host and followers already share the low 32 bits of an NPC seed.
// Separate buckets from the patrol and ambulance in response.ts.
export function motorcycleSeed(seed:number){
  const slot=Math.imul(seed,0x9e3779b1)>>>24
  return (seed>>>0)!==0&&(slot===0||slot===5)
}

export const bikeModel=13
export const bikeDiscs=[-.667,-.334,0,.334,.667] as const
export const bikeRadius=.409
// Lean into a bend about the contact line. Bound the angle on the tight
// evasive turns used by traffic and stand upright again when stopped.
export function bikeLean(speed:number,curvature=0){
  return Math.max(-.31,Math.min(.31,Math.atan(speed*speed*curvature/9.81)))
}
