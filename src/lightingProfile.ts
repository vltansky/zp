import {Color} from 'three'
import {winter} from './season.ts'
import {falls,raining} from './wetness.ts'

// Winter opens in the last light of a snowy afternoon: the garlands are on and
// the whole street is still readable.
export const initialAtmosphere=winter?{hour:15.75,weather:'Rain'}:{hour:8,weather:'Clear'}
export const hazeByQuality=[.0051,.00337,.00255]
// Share of that haze left in clear daylight. Street panoramas of August 2016
// keep near-black windows 300 m away, while the full haze lifted the darkest
// twentieth of the picture from L* 13 to 25. The low preset draws fewer
// streets and keeps more haze over the place where they end.
const clearAir=[.45,.3,.3]
export const clearHaze=(quality:number,day:number)=>1+(clearAir[quality]-1)*day

export function weatherFogDensity(quality:number,weather:string,hazeScale:number){
  // Falling snow hides more of a street than rain does.
  if(winter&&falls(weather))return weather==='Storm'?.0185:.0082
  return weather==='Mist'?.013:weather==='Storm'?.0072:raining(weather)?.0063:hazeByQuality[quality]*hazeScale
}

const clamp01=(value:number)=>Math.max(0,Math.min(1,value))
function smooth(min:number,max:number,value:number){
  const t=clamp01((value-min)/(max-min))
  return t*t*(3-2*t)
}

// Zaporizhzhia at the end of December: sunrise about 7:25, sunset about 15:55,
// and at noon the sun stands 19 degrees high. The night takes the other half of
// the circle, so the short day never leaks into it.
const sunrise=7.42,dayLength=8.5
function winterSun(hour:number){
  const since=(hour-sunrise+24)%24
  return Math.PI*(since<dayLength?since/dayLength:1+(since-dayLength)/(24-dayLength))
}
const winterHeight=(angle:number)=>Math.sin(angle)*(angle<Math.PI?.4:1.5)

// Keep the established summer daylight and artificial-light schedule. Civil
// twilight adds residual skylight below the horizon, independently of the sun.
export function lightingProfile(hour:number,weather:string){
  const angle=winter?winterSun(hour):(hour-5.35)*Math.PI/14.55
  const altitude=winter?winterHeight(angle):Math.sin(angle)
  const day=clamp01(altitude*3)
  const wet=raining(weather),cloud=weather!=='Clear',storm=weather==='Storm'
  const twilight=smooth(-.20,0,altitude)*(1-smooth(0,1/3,altitude))
  // The warm summer belongs to the sun and to the ground bounce. The sky fill
  // is blue, so shade reads neutral instead of brown. Dusk leans lilac.
  // A closed cloud layer hides the blue and its image lighting is grey too
  // (cloudDeck.ts), so the fill is almost neutral and a shade cool.
  const skyColor=new Color(0x9aadd0).lerp(new Color(storm?0xa8b0ba:wet?0xc9cdd2:cloud?0xd2d7dc:0xceddf6),day)
  skyColor.lerp(new Color(0xbcb6e2),twilight*(cloud?.25:.65))
  const groundColor=new Color(0x9b9b9e).lerp(new Color(0xc1b199),day)
  // Without sun the street returns grey light, not the warm summer bounce.
  groundColor.lerp(new Color(wet?0xa3a29f:cloud?0xb6b2aa:0xe2c8a0),day)
  const fogColor=new Color(0x1d2b40).lerp(new Color(storm?0x66737f:wet?0xbec2c3:cloud?0xbec5ca:0xe9d8bb),day)
  fogColor.lerp(new Color(storm?0x3c4757:cloud?0x647287:0x7a789f),twilight*.82)
  // Fade the warm horizon before blue twilight takes over. Keep the
  // calibrated noon and overcast palette, including the cool sky in shade.
  // By eight in the morning, when the game opens, the August sun stands almost
  // thirty degrees up and lights the street nearly as white as at noon.
  const lowSun=cloud?0:smooth(0,.32,altitude)*(1-smooth(.22,.52,altitude))
  const sunColor=new Color(0xffa45c).lerp(new Color(cloud?0xf6f7f8:0xffe0b0),cloud?1:clamp01(altitude*1.6)*(1-.32*lowSun))
  fogColor.lerp(new Color(0xffbb7a),.5*lowSun)
  // Ease visibility at both ends of the clear morning so moving the
  // clock never switches fog abruptly or overrides an explicit weather preset.
  const hazeScale=cloud?1:1-smooth(6,7.5,hour)+smooth(9,10.5,hour)
  // Low clear sun lights up the horizon on its side of the sky.
  const glow=cloud?0:smooth(-.14,.04,altitude)*(1-smooth(.18,.5,altitude))
  // Daylight adds a cool component to distant air. Vanish at low sun so
  // amber sunsets and the lilac twilight keep their existing colours.
  const air=cloud?0:smooth(.18,.66,altitude)
  const airTint=new Color(1-.26*air,1-.04*air,1+.45*air)
  // A white ground returns cold sky light from below, and the air over it is pale.
  if(winter){
    // The low sun gilds the snow at the ends of the day and is white at noon.
    sunColor.lerp(new Color(0xfff1e2),.62*smooth(.16,.38,altitude))
    skyColor.lerp(new Color(0xc3d0e4),.45*day)
    groundColor.lerp(new Color(0xc9d4e4),.8)
    fogColor.lerp(new Color(cloud?0xd3dae3:0xd8dfea),.6*day)
    fogColor.lerp(new Color(0x46546f),.5*(1-day)*(cloud?1:.5))
  }
  // A thunderhead takes about half the light of an ordinary rain cloud. The
  // horizon stays a little brighter than the zenith, as under a squall line.
  // Clear sky fill is about a quarter of direct sun on open ground, as deep as
  // the shade in the 2016 street panoramas. A brighter fill washed out
  // portico, crown and kerb shadows. Overcast keeps its soft fill.
  return {
    glow,hazeScale,airTint,sunColor,angle,altitude,day,twilight,skyColor,groundColor,fogColor,
    // What is left of the sun under cloud only models form. At .63 it still
    // drew the shadow of every car and post.
    sunIntensity:(storm?.12:wet?.2:cloud?.26:4.35)*day,
    ambient:(.32+day*(cloud?2.36:.76)+twilight*(cloud?.25:.36))*(storm?.56:wet?.78:1),
    environment:.04+day*(storm?.22:wet?.35:cloud?.29:.32)+twilight*(cloud?.045:.075),
    background:.045+day*(storm?.27:wet?.76:cloud?.82:1.22)+twilight*(cloud?.13:.24)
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
    background:profile.background-.36*exposure,
    exposure
  }
}
