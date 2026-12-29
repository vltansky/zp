import {winter} from './season.ts'

// Rain wetness shared by ground and facade shaders. Kept apart from
// surface.ts, which loads textures at import and must stay out of the
// geometry worker that imports the masonry materials.
export const damp={value:0}
// Standing water in low spots, 0..1. It gathers after the film and outlasts it.
export const pools={value:0}
// Street probes stay visible in the last pools after the asphalt has dried.
export const wetRoads=()=>damp.value>.02||pools.value>0
// Drops in the air right now: 0 dry, 1 steady rain, stormRain in a downpour.
export const rainfall={value:0}

// The same for snow, which leaves the city white and dry.
export const snowfall={value:0}
const snows=(weather:string)=>!winter||!falls(weather)?0:weather==='Storm'?1.6:1

const stormRain=1.7
// Something falls from the sky. In winter the same two forecasts bring snow.
export const falls=(weather:string)=>weather==='Rain'||weather==='Storm'
// The only question the rest of the game should ask about the forecast.
export const raining=(weather:string)=>!winter&&falls(weather)
// Mist, rain and snow close the far city. Its blocks carry a clear day's haze,
// so left on they stand crisp and afloat above a street lost in the snowfall.
export const farView=(weather:string)=>weather!=='Mist'&&!falls(weather)
/** Tyres and boots slip: on rain, and all winter long. */
export const slippery=(weather:string)=>winter||raining(weather)
const falling=(weather:string)=>winter?0:weather==='Storm'?stormRain:raining(weather)?1:0

// Seconds to run the whole range. Hot summer asphalt dries within two
// minutes of play, puddles stay for another minute and a half.
const pace={wet:9,dry:110,fill:26,drain:200,shower:3.5}
const step=(value:number,goal:number,amount:number)=>value<goal?Math.min(goal,value+amount):Math.max(goal,value-amount)

export function soak(dt:number,weather:string){
  const rain=falling(weather)
  snowfall.value=step(snowfall.value,snows(weather),dt/pace.shower)
  rainfall.value=step(rainfall.value,rain,dt/pace.shower)
  damp.value=step(damp.value,rain?1:0,rain?dt*rain/pace.wet:dt/pace.dry)
  // A dry street absorbs the first drops before any water can stand.
  if(rain){if(damp.value>.6)pools.value=step(pools.value,1,dt*rain/pace.fill)}
  else pools.value=step(pools.value,0,dt/pace.drain)
}
// Captures compare identical frames, so they skip the transition.
export function settleWetness(weather:string){
  snowfall.value=snows(weather)
  rainfall.value=falling(weather)
  damp.value=pools.value=raining(weather)?1:0
}
