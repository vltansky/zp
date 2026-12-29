// One wind for the whole city. Leaves and flags share its clock, so both
// freeze together in reference captures and hurry together in the rain.
export const windTime={value:0}
// One pressure envelope for fabric and suspension wires across the city.
export const windGust={value:0}
// The prevailing summer wind that slants the rain in rain.ts.
export const wind:readonly [x:number,z:number]=[-.857,.515]
// Turns local +x downwind.
export const windYaw=Math.atan2(-wind[1],wind[0])
