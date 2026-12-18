import {setAvenueTime} from './clockHands.ts'
import type {Player} from './motion.ts'
import {sunCascade,districtShadow,squareContrast} from './sunCascade.ts'
import {ShadowCache} from './shadowCache.ts'
import {castsProxyShadows} from './shadowProxy.ts'
import {streetTime,lampPower} from './lampGlow.ts'
import {carReflections} from './vehicle.ts'
import {vista} from './damba.ts'
import {aprilHaze} from './aprilPlan.ts'
import {setWindowLight} from "./buildings.ts"
import * as T from 'three'
import sky from '../assets/sky.webp'
import {damp,time} from './surface.ts'
import {clamp} from './geography.ts'
const openSky=new T.Color(0xa2b7cc),dayMist=new T.Color(0xd1dce7)
const baseHaze=[.0051,.00337,.00255]
// Until the sky decodes, Three has no PMREM for scene.environment and builds
// every lit material without it, then again with it. Boot waits for the image
// so the first frame compiles only the variants the game keeps using.
let skyLoaded=()=>{}
export const skyReady=new Promise<void>(resolve=>skyLoaded=resolve)
const skyMap=new T.TextureLoader().load(sky,()=>skyLoaded(),undefined,()=>skyLoaded())
export class Atmosphere {
  sky=skyMap
  private cascade:ReturnType<typeof sunCascade>
  sun=new T.DirectionalLight()
  ambient=new T.HemisphereLight(0xe5eeff,0xc1b199,1.52)
  scene:T.Scene
  drops:T.LineSegments
  hour=8.5
  weather='Clear'
  quality=1
  reduced=false
  reduce(value:boolean){
    if(value===this.reduced)return
    this.reduced=value
    this.set()
  }
  dir=new T.Vector3()
  light=1
  private shadowRevision=-1
  private actorsShown=false
  private shadowCache=new ShadowCache()
  private readonly maxShadowMapSize:number
  headlights=new T.SpotLight(0xffefdb,0,64,.57,.84,1.38)
  lights=Array.from({length:4},()=>new T.PointLight(0xffc074,0,20,1.72))
  constructor(scene:T.Scene,maxShadowMapSize=4096){
    this.maxShadowMapSize=maxShadowMapSize
    this.scene=scene
    this.sky.colorSpace=T.SRGBColorSpace;this.sky.mapping=T.EquirectangularReflectionMapping
    scene.background=this.sky;scene.environment=this.sky
    scene.add(this.headlights,this.headlights.target,...this.lights,this.ambient,this.sun,this.sun.target)
    this.cascade=sunCascade(scene)
    const shadow=this.sun.shadow
    shadow.autoUpdate=false
    shadow.normalBias=.025;shadow.bias=-.00021;shadow.radius=2.3
    castsProxyShadows(this.sun)
    const vertices=[]
    for(let j=0;j<2200;j++){
      const x=Math.random()*36-18,y=Math.random()*25,z=Math.random()*36-18
      vertices.push(x,y,z,x-.075,y+.43,z)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    this.drops=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xcbe7f5,transparent:true,opacity:.45,depthWrite:false}))
    scene.add(this.drops)
    this.set()
  }
  set(){
    const {scene,sun,hour,weather,quality}=this
    const shadowSize=this.reduced?1024:quality===2&&this.maxShadowMapSize>=4096?4096:2048
    const shadowExtent=shadowSize===4096?88:49
    if(sun.shadow.mapSize.x!==shadowSize){
      sun.shadow.map?.dispose()
      sun.shadow.map=null
      this.shadowCache.dispose()
      sun.shadow.mapSize.set(shadowSize,shadowSize)
      Object.assign(sun.shadow.camera,{left:-shadowExtent,right:shadowExtent,bottom:-shadowExtent,top:shadowExtent,near:5,far:235})
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.needsUpdate=true
    }
    const wet=weather==='Rain',cloud=weather!=='Clear'
    damp.value=wet?1:0
    const a=(hour-5.35)*Math.PI/14.55,altitude=Math.sin(a)
    this.dir.set(Math.cos(a),altitude*.96,.76*altitude-.28).normalize()
    const day=this.light=clamp(altitude*3,0,1)
    setWindowLight(day)
    streetTime(day)
    setAvenueTime(hour)
    // Keep warm side light on the limestone at opening time. At noon the
    // sun approaches white, while cloud cover removes the amber cast.
    const warm=new T.Color(0xffad66).lerp(new T.Color(0xfff3e1),cloud?1:clamp(altitude*1.07,0,1))
    sun.color.copy(warm)
    // Removing a shadow caster at sunset recompiles all receiving materials.
    // Retain its shader slot, but freeze the shadow map while the sun is off.
    sun.intensity=(cloud?.63:2.98)*day
    sun.castShadow=quality>0
    sun.shadow.needsUpdate=sun.castShadow&&(day>0||!sun.shadow.map)
    this.shadowCache.dirty=true
    this.cascade.set(sun,districtShadow(quality,this.reduced,this.maxShadowMapSize))
    // Diffuse sky and paving bounce in shaded courtyards. Keep the night
    // floor and wet-weather contrast independent of the clear-day exposure.
    this.ambient.groundColor.set(0xc1b199).lerp(new T.Color(0xd2d6db),cloud?0:day)
    this.ambient.intensity=(.42+day*(cloud?2.11:1.67))*(wet?.78:1)
    this.ambient.color.set(cloud?0xc5d3e4:0xcbdfff)
    scene.environmentIntensity=.05+day*(wet?.34:cloud?.28:.46)
    scene.backgroundIntensity=.064+day*(cloud?.68:1.52)
    scene.backgroundBlurriness=cloud?.32:0
    scene.backgroundRotation.y=a-1.38
    carReflections(this.sky,scene.backgroundIntensity,scene.backgroundRotation.y)
    const fog=new T.Color(0x28344b).lerp(cloud?new T.Color(0xb7c3cd):new T.Color(0xd1dce7),day)
    scene.fog=new T.FogExp2(fog,weather==='Mist'?.013:wet?.0063:baseHaze[quality])
    this.drops.visible=wet
  }
  // Moving actors are redrawn over cached static shadows every frame.
  cacheShadows(renderer:T.WebGLRenderer,actors:T.Object3D[]){
    this.shadowCache.install(renderer,this.sun,actors)
  }
  // Recompute from the base every frame. Both the bridge and the river can
  // request a clear view, so take the clearer one without compounding them.
  shoreHaze(weight:number){
    if(!(this.scene.fog instanceof T.FogExp2))return
    const density=baseHaze[this.quality]*(1-.822*weight)
    if(this.weather==='Overcast')this.scene.fog.density=density
    if(this.weather==='Clear'&&weight>0)this.scene.fog.density=Math.min(this.scene.fog.density,density)
  }
  frame(p:T.Vector3,t:number,driver:Player,tilt:number,lamps:T.Vector3[],streamRevision=0,actorVisible=false,settled=true){
    if(this.weather==='Clear'&&this.scene.fog instanceof T.FogExp2){
      const haze=aprilHaze(p.x,p.z),d=this.light,exposure=squareContrast(haze)*d
      // Keep the low end of the 171A street front legible against the
      // sunlit 214 wing. Rebuild from daylight, never from the last frame.
      this.scene.fog.density=baseHaze[this.quality]*haze*(1-.827*vista(p.x,p.z))
      this.scene.fog.color.set(0x28344b).lerp(dayMist,d).lerp(openSky,exposure)
      this.scene.backgroundIntensity=.064+1.52*d-.46*exposure
      this.scene.environmentIntensity=.05+.46*d-.132*exposure
      this.ambient.intensity=.42+1.67*d-.434*exposure
    }
    // Spotlight follows the bumper. Camera orbit and wall clearance
    // must never move the beam, even when the car becomes hidden.
    const {drive,x:cx,y:cy,z:cz,yaw}=driver
    this.headlights.intensity=drive?(1-this.light)*49+5*damp.value:0
    if(this.headlights.intensity){
      this.headlights.position.set(cx+Math.sin(yaw)*2.15,cy+.71+tilt*2.15,cz-Math.cos(yaw)*2.15)
      this.headlights.target.position.set(cx+Math.sin(yaw)*15,cy-.12+tilt*15,cz-Math.cos(yaw)*15)
    }
    // Keep the light count stable. Recompiling all materials every time a new
    // block streams in would otherwise cause a hitch on night drives.
    if(this.light<1)lamps.sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p))
    for(let i=0;i<this.lights.length;i++){
      const lamp=this.lights[i]
      lamp.intensity=lamps[i]?(1-this.light)*lampPower(lamps[i]):0
      if(lamp.intensity)lamp.position.copy(lamps[i])
    }
    time.value=t
    const target=this.sun.target.position
    // Snap shadow coverage to a fixed grid instead of crawling across the façade.
    const x=Math.round(p.x/6)*6,y=Math.round(p.y/3)*3,z=Math.round(p.z/6)*6
    // Visible actors can animate while stationary. Keep one dirty frame
    // after switching to first person to erase their last shadow. Only
    // streaming and the grid snap invalidate the cached static casters.
    const moved=streamRevision!==this.shadowRevision||x!==target.x||y!==target.y||z!==target.z
    if(moved)this.shadowCache.dirty=true
    if(actorVisible||this.actorsShown||moved)
      this.sun.shadow.needsUpdate=this.sun.castShadow&&(this.light>0||!this.sun.shadow.map)
    this.actorsShown=actorVisible
    this.shadowRevision=streamRevision
    target.set(x,y,z)
    this.sun.position.copy(target).addScaledVector(this.dir,115)
    this.cascade.frame(p,this.dir,streamRevision,settled)
    if(this.drops.visible){
      this.drops.position.set(p.x,p.y-8,p.z)
      const attr=this.drops.geometry.attributes.position
      for(let i=0;i<attr.count;i+=2){
        const y=(i*35.473+25000-t*13)%25
        attr.setY(i,y);attr.setY(i+1,y+.43)
      }
      attr.needsUpdate=true
    }
  }
}
