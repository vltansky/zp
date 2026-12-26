import {Color} from 'three'

// Everything the forecast decides that shows at once. Rain and wet ground have
// their own pace in wetness.ts.
export interface SkyLevels{
  sky:Color;ground:Color;sun:Color;fog:Color
  ambient:number;sunlight:number;environment:number;background:number;density:number
  disc:number;rays:number;glow:number;stops:number;clearAir:number;flecks:number;cloud:number
}
// Seconds between two forecasts. Long enough to read as weather, short enough
// that a player who opened the menu sees what the button did.
const turnSeconds=2.6

export function mixLevels(from:SkyLevels,goal:SkyLevels,share:number):SkyLevels{
  const mixed={...goal}
  for(const key of Object.keys(goal) as (keyof SkyLevels)[]){
    const a=from[key],b=goal[key]
    Object.assign(mixed,{[key]:a instanceof Color?a.clone().lerp(b as Color,share):a+((b as number)-a)*share})
  }
  return mixed
}

// `share` runs 0 to 1. `veil` peaks at the middle, where the panorama and the
// cloud layer change places behind it.
export function turnShape(seconds:number){
  const t=Math.max(0,Math.min(1,seconds/turnSeconds))
  return {share:t*t*(3-2*t),veil:Math.sin(Math.PI*t)**.6,swapped:t>=.5,done:t>=1}
}
