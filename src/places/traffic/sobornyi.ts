// The short turns across the median at Heroiv Krut and Pivdennoukrainska
// need a full tail's clearance before the next approach enters.
export const avenueTurn=(x:number,z:number)=>x===94.19&&z===-457.39||x===737.03&&z===52.18

// Three lanes approach Pivdennoukrainska. Stop before the turn starts
// steering cars across a neighbouring lane.
export const avenueStop=(road:number)=>road===176305113?10:0

// Velychara crosses Sobornyi between graph nodes. Both directions
// must use the same priority rule as the cars approach one another.
export const avenueCrossing=(a:number,b:number)=>
  a===29498063&&b===163080377||b===29498063&&a===163080377
