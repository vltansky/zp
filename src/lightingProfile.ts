import {Color} from 'three'
import {raining} from './wetness.ts'

export const initialAtmosphere={hour:8,weather:'Clear'}
export const hazeByQuality=[.0051,.00337,.00255]

export function weatherFogDensity(quality:number,weather:string,hazeScale:number){
  return weather==='Mist'?.013:weather==='Storm'?.0072:raining(weather)?.0063:hazeByQuality[quality]*hazeScale
}

const clamp01=(value:number)=>Math.max(0,Math.min(1,value))
function smooth(min:number,max:number,value:number){
  const t=clamp01((value-min)/(max-min))
  return t*t*(3-2*t)
}

// Keep the established summer daylight and artificial-light schedule. Civil
// twilight adds residual skylight below the horizon, independently of the sun.
export function lightingProfile(hour:number,weather:string){
  const angle=(hour-5.35)*Math.PI/14.55
  const altitude=Math.sin(angle)
  const day=clamp01(altitude*3)
  const wet=raining(weather),cloud=weather!=='Clear',storm=weather==='Storm'
  const twilight=smooth(-.20,0,altitude)*(1-smooth(0,1/3,altitude))
  // Hot summer: a bleached, slightly dusty sky fill and sun-baked ground
  // bounce keep the shade warm instead of blue. Dusk leans lilac.
  const skyColor=new Color(0x9aadd0).lerp(new Color(storm?0xa3b2c4:cloud?0xc5d3e4:0xdedfe6),day)
  skyColor.lerp(new Color(0xbcb6e2),twilight*(cloud?.25:.65))
  const groundColor=new Color(0x9b9b9e).lerp(new Color(0xc1b199),day)
  if(!cloud)groundColor.lerp(new Color(0xe2c8a0),day)
  const fogColor=new Color(0x1d2b40).lerp(new Color(storm?0x66737f:cloud?0xb7c3cd:0xe9d8bb),day)
  fogColor.lerp(new Color(storm?0x3c4757:cloud?0x647287:0x7a789f),twilight*.82)
  // Fade the warm horizon before blue twilight takes over. Keep the
  // calibrated noon and overcast palette, including the cool sky in shade.
  const lowSun=cloud?0:smooth(0,.32,altitude)*(1-smooth(.52,.91,altitude))
  const sunColor=new Color(0xffa45c).lerp(new Color(cloud?0xfff3e1:0xffe0b0),cloud?1:clamp01(altitude*1.07)*(1-.32*lowSun))
  fogColor.lerp(new Color(0xffbb7a),.5*lowSun)
  // Ease visibility at both ends of the clear morning so moving the
  // clock never switches fog abruptly or overrides an explicit weather preset.
  const hazeScale=cloud?1:1-smooth(6,7.5,hour)+smooth(9,10.5,hour)
  // Low clear sun lights up the horizon on its side of the sky.
  const glow=cloud?0:smooth(-.14,.04,altitude)*(1-smooth(.18,.5,altitude))
  // Daylight adds a cool component to distant air. Vanish at low sun so
  // amber sunsets and the lilac twilight keep their existing colours.
  const air=cloud?0:smooth(.18,.66,altitude)
  const airTint=new Color(1-.11*air,1+.01*air,1+.20*air)
  // A thunderhead takes about half the light of an ordinary rain cloud. The
  // horizon stays a little brighter than the zenith, as under a squall line.
  // Clear sky fill is about a third of direct sun on open ground, so cast
  // shadows read at roughly 3:1 after tone mapping. A brighter fill washed
  // out portico, crown and kerb shadows; a weaker one turned the warm summer
  // palette's shaded plaster muddy. Overcast keeps its soft fill.
  return {
    glow,hazeScale,airTint,sunColor,angle,altitude,day,twilight,skyColor,groundColor,fogColor,
    sunIntensity:(storm?.24:cloud?.63:3.9)*day,
    ambient:(.32+day*(cloud?2.21:1.1)+twilight*(cloud?.25:.36))*(storm?.56:wet?.78:1),
    environment:.04+day*(storm?.22:wet?.35:cloud?.29:.4)+twilight*(cloud?.045:.075),
    background:.045+day*(storm?.27:cloud?.699:1.539)+twilight*(cloud?.13:.24)
  }
}

function reflectedLight(profile:ReturnType<typeof lightingProfile>){
  const {skyColor,groundColor,ambient,sunColor,sunIntensity}=profile
  return skyColor.clone().lerp(groundColor,.25).multiplyScalar(.75*ambient)
    .add(sunColor.clone().multiplyScalar(.4*sunIntensity))
}

const surveyLight=reflectedLight(lightingProfile(13,'Clear'))
const luminance=({r,g,b}:Color)=>.2126*r+.7152*g+.0722*b

// Stops between this hour and weather and a clear afternoon. The metered
// exposure subtracts them, so rain and dusk stay as dark as they are lit.
export function lightStops(profile:ReturnType<typeof lightingProfile>){
  return Math.log2(luminance(reflectedLight(profile))/luminance(surveyLight))
}

// The small flyover renderer starts from colour imagery. Apply the game's
// relative illumination in display space without loading its scene or HDR sky.
export function previewLighting(hour:number,weather:string){
  const profile=lightingProfile(hour,weather)
  const light=reflectedLight(profile)
  // The survey already contains daylight. Apply only the change from
  // clear afternoon light, so the baked colours are not warmed twice.
  const tint:[number,number,number]=[
    Math.pow(light.r/surveyLight.r,1/2.2),
    Math.pow(light.g/surveyLight.g,1/2.2),
    Math.pow(light.b/surveyLight.b,1/2.2)
  ]
  return {
    hour,weather,tint,day:profile.day,wet:Number(raining(weather)),
    fog:profile.fogColor.clone().multiply(profile.airTint).convertLinearToSRGB().toArray(),
    density:weatherFogDensity(1,weather,profile.hazeScale)
  }
}

// The landmark contrast correction is local to clear weather. Apply it to
// the immutable time/weather profile, not the previous frame's values.
export function clearLighting(profile:ReturnType<typeof lightingProfile>,contrast:number){
  // Scale with the fill rather than subtracting a fixed amount, so the
  // weaker clear-day fill keeps the same relative square contrast.
  const exposure=clamp01(contrast)*profile.day
  return {
    ambient:profile.ambient*(1-.208*exposure),
    environment:profile.environment*(1-.259*exposure),
    background:profile.background-.46*exposure,
    exposure
  }
}
