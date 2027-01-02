import * as T from 'three'
import {initialAtmosphere,lightingProfile} from './lightingProfile.ts'

export const ATMOSPHERE_LUT_WIDTH=256
export const ATMOSPHERE_LUT_HEIGHT=64
// Linear HDR upper bound encoded into 8-bit RGBA channels (shader multiplies by this).
export const ATMOSPHERE_LUT_MAX=2.5

const clamp01=(value:number)=>Math.max(0,Math.min(1,value))
const smooth=(min:number,max:number,value:number)=>{
  const t=clamp01((value-min)/(max-min))
  return t*t*(3-2*t)
}
const toByte=(value:number)=>Math.round(clamp01(value)*255)

// Precompute a 256x64 RGBA8 atmospheric lookup table:
// - X (u in [0,1]): azimuth relative to sun via cosAz = 2u - 1 (0 = away, 1 = toward sun)
// - Y (v in [0,1]): elevation via elev = v^2 (0 = horizon/far haze, 1 = zenith)
// - RGB: linear HDR directional atmospheric haze color scaled by 1 / ATMOSPHERE_LUT_MAX
// - A: horizon veil blend weight for sky pixels
export function fillAtmosphereLut(data:Uint8Array,hour:number,weather:string){
  const profile=lightingProfile(hour,weather)
  const {altitude,day,twilight,glow,fogColor,airTint,sunColor,skyColor}=profile
  const clear=weather==='Clear'?1:0
  const overcast=weather==='Overcast'?1:0
  // Rain and mist blur the cloud layer of cloudDeck.ts. Dry cloud keeps its
  // folds, and so does a thunderhead, which the lightning has to light.
  const veil=weather==='Rain'?.62:weather==='Mist'?.8:weather==='Overcast'?.12:weather==='Storm'?.2:0
  const deck=veil*Math.min(1,day+twilight*.6)
  const lowSun=clear*smooth(0,.32,altitude)*(1-smooth(.22,.52,altitude))
  const dusk=clear*Math.max(glow,twilight)
  // On a clear day only the lowest sky pales. The August 2016 panoramas keep
  // blue between the clouds down to the roofs: L* 52 to 57, b* -26 to -38.
  const open=clear*day*(1-dusk)

  // Base horizon color in linear space (matches scene.fog.color at profile level).
  const baseR=fogColor.r*airTint.r
  const baseG=fogColor.g*airTint.g
  const baseB=fogColor.b*airTint.b

  // Warm sun glare tint (matches optics.ts glare lerp) and golden-amber scatter tint.
  const sunR=sunColor.r*.5+.5
  const sunG=sunColor.g*.5+.465
  const sunB=sunColor.b*.5+.39
  const goldR=sunR*.5+.5
  const goldG=sunG*.5+.29
  const goldB=sunB*.5+.10

  // Zenith sky target for upper-elevation rows so high sky stays clean.
  const zenithScale=(.18+.82*day+.22*twilight)*(1-.4*(weather==='Rain'?day:0))
  const zenR=skyColor.r*zenithScale
  const zenG=skyColor.g*zenithScale
  const zenB=skyColor.b*zenithScale

  // Street lamps and mills light the haze over the city from below: a warm
  // grey band over the roofs that thins out into the blue of the zenith. It
  // is part of the table, so no pixel pays for it. Low cloud returns more.
  const town=(1-day)*(1-.8*twilight)*(clear?.7:.9)

  const invScale=1/ATMOSPHERE_LUT_MAX
  const wMax=ATMOSPHERE_LUT_WIDTH-1
  const hMax=ATMOSPHERE_LUT_HEIGHT-1

  for(let y=0;y<ATMOSPHERE_LUT_HEIGHT;y++){
    const v=y/hMax
    const elev=v*v
    const horizBand=Math.exp(-elev*4.2)
    const midBand=Math.exp(-elev*1.9)
    // Sunset/dusk rose-coral arch just above the horizon line.
    const beltBand=Math.exp(-elev*2.2)*(1-Math.exp(-elev*11))
    const skyMix=smooth(.12,.85,elev)*.55
    const baseBand=Math.exp(-elev*(7.5+5*open))*(.62-.16*open)+Math.exp(-elev*2.2)*(.1-.07*open)
    const glowExp=Math.exp(-elev*3)
    const townBand=town*Math.exp(-elev*5)

    for(let x=0;x<ATMOSPHERE_LUT_WIDTH;x++){
      const u=x/wMax
      const cosAz=u*2-1
      const toward=Math.max(0,cosAz)
      const antiSolar=clamp01((.2-cosAz)/1.2)

      // Start from calibrated base horizon radiance and ease toward zenith sky.
      let r=baseR*1.08
      let g=baseG*1.08
      let b=baseB*1.08
      r=r+(zenR-r)*skyMix
      g=g+(zenG-g)*skyMix
      b=b+(zenB-b)*skyMix

      // Cooler blue-slate aerial haze looking away from the sun for foreground-to-skyline separation.
      const coolStrength=clear*(day*.62+dusk*.50)*antiSolar*(.45+.55*midBand)
      r*=1-.25*coolStrength
      g*=1-.05*coolStrength
      b*=1+.30*coolStrength
      if(dusk>0&&antiSolar>0){
        const shadowMix=.26*dusk*antiSolar*horizBand
        r=r+(.22-r)*shadowMix
        g=g+(.33-g)*shadowMix
        b=b+(.60-b)*shadowMix
      }

      // Warmer golden/amber forward-scattered haze looking toward the sun.
      if(clear>0){
        const toward2=toward*toward
        const toward3=toward2*toward
        // Gentle daylight Mie forward scatter (preserves calibrated noon exposure).
        const mieDay=day*(.085*toward+.19*toward3)*(.45+.55*horizBand)
        r+=sunR*mieDay
        g+=sunG*mieDay*.93
        b+=sunB*mieDay*.70

        // Rich golden/amber low-sun, sunrise and sunset horizon glow.
        if(glow>0||lowSun>0){
          const warmLow=(glow*1.04+lowSun*.42)*(.22+1.02*Math.pow(toward,2.3))*horizBand
          r+=goldR*warmLow
          g+=goldG*warmLow
          b+=goldB*warmLow
        }

        // Richer sunset/dusk upper-horizon gradient: rose-apricot toward sun, lilac-blue away.
        if(dusk>0){
          const rose=dusk*(.25+.75*toward)*beltBand*.42
          r+=.96*rose
          g+=.42*rose
          b+=.36*rose
        }
        if(twilight>0){
          const lilac=twilight*(1-toward)*beltBand*.22
          r+=.46*lilac
          g+=.44*lilac
          b+=.78*lilac
        }
      }else if(overcast>0&&day>0){
        // Faint neutral forward brightening through thin overcast cloud.
        const cloudGlow=.04*day*toward*toward*horizBand
        r+=cloudGlow
        g+=cloudGlow
        b+=cloudGlow
      }

      r+=(.078-r)*townBand
      g+=(.061-g)*townBand
      b+=(.054-b)*townBand

      const glowBand=(glow*.25+twilight*clear*.14)*(.55+.45*toward)*glowExp
      const alpha=Math.min(.92,Math.max(deck,baseBand+glowBand+.28*townBand))

      const offset=(y*ATMOSPHERE_LUT_WIDTH+x)*4
      data[offset]=toByte(r*invScale)
      data[offset+1]=toByte(g*invScale)
      data[offset+2]=toByte(b*invScale)
      data[offset+3]=toByte(alpha)
    }
  }
  return data
}

// Persistent 256x64 RGBA8 atmospheric LUT (64 KB). Recomputes only when hour
// or weather changes so per-frame CPU cost is strictly zero.
export class AtmosphereLut{
  readonly width=ATMOSPHERE_LUT_WIDTH
  readonly height=ATMOSPHERE_LUT_HEIGHT
  readonly data=new Uint8Array(ATMOSPHERE_LUT_WIDTH*ATMOSPHERE_LUT_HEIGHT*4)
  readonly texture:T.DataTexture
  // The bytes on screen when the weather turned, and those it turns into.
  private from?:Uint8Array
  private goal?:Uint8Array
  private lastHour=NaN
  private lastWeather=''
  private updates=0

  constructor(hour=initialAtmosphere.hour,weather=initialAtmosphere.weather){
    // RGBA8 UnsignedByteType with LinearFilter is core WebGL2 on every GPU.
    this.texture=new T.DataTexture(this.data,this.width,this.height,T.RGBAFormat,T.UnsignedByteType)
    this.texture.minFilter=T.LinearFilter
    this.texture.magFilter=T.LinearFilter
    this.texture.wrapS=T.ClampToEdgeWrapping
    this.texture.wrapT=T.ClampToEdgeWrapping
    this.texture.colorSpace=T.NoColorSpace
    this.texture.generateMipmaps=false
    this.texture.flipY=false
    this.update(hour,weather)
  }

  get updateCount(){return this.updates}

  update(hour:number,weather:string){
    if(hour===this.lastHour&&weather===this.lastWeather)return false
    this.lastHour=hour
    this.lastWeather=weather
    fillAtmosphereLut(this.goal??this.data,hour,weather)
    this.texture.needsUpdate=true
    this.updates++
    return true
  }

  // Start a crossfade from whatever is shown now.
  hold(){
    this.from=this.data.slice()
    this.goal??=this.data.slice()
  }

  // `veil` closes the horizon haze over the whole sky, so that the panorama
  // and the cloud layer can change places behind it.
  blend(share:number,veil:number){
    const {from,goal,data}=this
    if(!from||!goal)return
    if(share>=1){
      data.set(goal)
      this.from=this.goal=undefined
    }else for(let i=0;i<data.length;i++){
      const value=from[i]+(goal[i]-from[i])*share
      data[i]=Math.round(i%4===3?value+(255-value)*veil:value)
    }
    this.texture.needsUpdate=true
  }

  dispose(){
    this.texture.dispose()
  }
}
