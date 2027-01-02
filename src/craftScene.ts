import type * as T from 'three'
import {Frustum,Group,Matrix4,Mesh,Sphere} from 'three'
import {finish,inSlices} from './startupWork.ts'
import {findSpots} from './craftSpots.ts'
import {boatRoutes,hulls} from './boatRoutes.ts'
import {prepareBoats} from './boatModel.ts'
import {prepareHelicopter} from './helicopterModel.ts'
import type {Player} from './motion.ts'
import type {Controls} from './control.ts'
import type {Atmosphere} from './light.ts'
import type {District} from './stream.ts'
import {AerialCity} from './aerialCity.ts'
import type {farCountry as FarCountry} from './farCountry.ts'
import {nightPower} from './lampGlow.ts'
import {Boats} from './boats.ts'
import {createCraft} from './craft.ts'
import {craftPlay} from './craftPlay.ts'
import {device} from './deviceProfile.ts'
import {clamp} from './planar.ts'
import {reliefCamera} from './relief.ts'
import {vipOpen,watchVip} from './vipCars.ts'

const smooth=(t:number)=>{t=clamp(t,0,1);return t*t*(3-2*t)}
// Frustum/distance culling scratch objects reused every frame to avoid GC.
const projScreen=new Matrix4(),frustum=new Frustum(),sphere=new Sphere()
const visiblePools=new Set<string>()
// Remember which helicopter sub-meshes originally cast shadows so restoring
// castShadow within range never enables it on glazing or rotor discs.
const shadowCasters=new WeakSet<T.Object3D>(),seenHelis=new WeakSet<T.Object3D>()
const shadowRange=80,behindShadowRange=20
const riverHorizon=(kind:keyof typeof hulls,mobile:boolean,flying:boolean)=>
  kind==='motorboat'?(mobile&&!flying?900:1500):(mobile&&!flying?1400:2500)

// Everything main.ts needs for the river and the air, behind one object:
// passing boats, the player's craft, and the simplified city seen from above.
export function craftScene(player:Player,ui:Controls,scene:T.Scene,district:District,
  {obstacle,busy,clock,wait,compile,air,renderer,actors,complete}:{obstacle:(x:number,z:number,r:number)=>boolean;busy:(x:number,z:number,r:number)=>boolean;clock:(now:number)=>number;
    wait:boolean;compile:(g:T.Object3D)=>Promise<unknown>;air:Record<string,T.IUniform>;
    renderer:T.WebGLRenderer;actors:readonly T.Object3D[];complete:(x:number,z:number,r:number)=>boolean}){
  const {world}=player,group=new Group()
  group.name='vessels'
  scene.add(group)
  let craft:ReturnType<typeof createCraft>|undefined,fleet:Boats|undefined
  // Nobody needs the river before the first streets are on screen. Build in
  // idle slices then, and compile before the first boat comes into view.
  function *build():Generator<void>{
    const spots=yield* findSpots(world,obstacle)
    spots.air.busy=busy
    boatRoutes()
    yield
    yield* prepareBoats()
    yield* prepareHelicopter()
    fleet=new Boats(spots.water,device.mobile)
    yield
    craft=createCraft(world,{fleet,mobile:device.mobile,spots})
    relief=reliefCamera(renderer,scene,{skip:[group,...actors],
      ready:complete,changed:patch=>{spots.air.relief=patch}})
    spots.air.open=relief.open
    // Asked for by the flight, drawn between frames.
    spots.air.survey=(x,z,ceil,still)=>{wanted={x,z,ceil,still}}
  }
  let relief:ReturnType<typeof reliefCamera>|undefined,wanted:{x:number;z:number;ceil:number;still:boolean}|undefined
  function ready(){
    player.craft=craft
    const look=()=>{craft!.vip=vipOpen()}
    look();watchVip(look)
    ui.vessels=craftPlay(ui,craft!,fleet!)
    ui.atlas.craft=craft!.markers
    group.add(fleet!.group,craft!.group)
  }
  let begun=wait
  if(wait){finish(build());ready()}
  const start=async()=>{
    begun=true
    await inSlices(build())
    // A driver fails only the warm-up here. The first draw compiles instead.
    await compile(fleet!.group).catch(error=>console.warn('boat materials',error))
    ready()
  }
  let loading:Promise<void>|undefined
  ui.prepareFlight=()=>loading??=start()
  let aerial:AerialCity|undefined,grounded=0,strength=0,frames=0
  // The country past the map edge arrives while the rotor spins up. Its shader
  // is linked and its images uploaded before the ground drops away.
  let country:Awaited<ReturnType<typeof FarCountry>>|undefined,asked=0,uploads=0
  async function openCountry(){
    const turn=++asked
    const {farCountry}=await import('./farCountry.ts')
    const made=await farCountry(air)
    if(turn===asked)await compile(made.mesh).catch(error=>console.warn('country material',error))
    if(turn!==asked){made.dispose();return}
    uploads=2
    scene.add(made.mesh)
    country=made
  }
  function closeCountry(){asked++;country?.dispose();country=undefined}
  // The lamps of the whole city arrive on the first flight after dusk.
  let lamps:Awaited<ReturnType<typeof import('./cityLamps.ts')['cityLamps']>>|undefined,lighting=0,retry=0
  async function lightCity(city:AerialCity){
    const turn=++lighting
    const {cityLamps}=await import('./cityLamps.ts')
    const made=await cityLamps(world,{pages:city.uniforms.pages,origin:city.uniforms.origin})
    if(turn===lighting)await compile(made.points).catch(error=>console.warn('lamp material',error))
    if(turn!==lighting){made.dispose();return}
    scene.add(made.points)
    lamps=made
  }
  function closeLamps(){lighting++;lamps?.dispose();lamps=undefined;retry=0}
  // Cars and people below must not brake for, or bump into, a craft that only
  // shares their map position. They read it as someone on another level.
  const above={x:0,y:0,z:0,yaw:0,drive:false,belowStreet:true}
  return {
    group,
    get craft(){return craft},
    get fleet(){return fleet},
    get active(){return craft?.active},
    get stands(){return craft?.stands()??[]},
    seen(p:Player){
      if(!craft?.active)return p
      above.x=p.x;above.y=p.y;above.z=p.z;above.yaw=p.yaw
      return above
    },
    // Height that relaxes streaming detail and haze. Zero except in flight and on a roof.
    get flying(){return !!craft?.flying},
    get altitude(){return craft?.flying?craft.height:player.roof?player.y-world.height(player.x,player.z):0},
    get covered(){return strength>.5},
    get stats(){return aerial?.stats},
    get country(){return country},
    get lamps(){return lamps},
    // Off for timing the view with and without the far layers in one session.
    wide:true,
    frame(camera:T.PerspectiveCamera,sky:Atmosphere,dt:number,now:number){
      if(!begun&&++frames>40&&!district.queue.length)void ui.prepareFlight().catch(error=>console.error('boats',error))
      if(!craft||!fleet)return
      const seconds=clock(now),flying=craft.flying||!!player.roof
      craft.frame(player,dt,seconds,sky)
      if(wanted){
        const {x,z,ceil,still}=wanted
        relief!.want(x,z,ceil,world.height(x,z),still)
        wanted=undefined
      }
      if(!craft.flying)relief!.drop()
      fleet.frame(camera.position,seconds,sky)
      // Gate river traffic and parked helicopters by camera frustum and range
      // so inland views don't emit off-screen vessel draw calls or burn 24k
      // helicopter shadow triangles in the sun shadow map.
      camera.updateMatrixWorld()
      projScreen.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(projScreen)
      const cx=camera.position.x,cy=camera.position.y,cz=camera.position.z
      const nearLimit=device.mobile?120:230
      visiblePools.clear()
      let anyWake=false,anyLamp=false
      for(const b of fleet.boats){
        if(!b.shown)continue
        const {kind}=b.route
        const d=Math.hypot(b.x-cx,b.z-cz)
        if(d>riverHorizon(kind,device.mobile,flying))continue
        sphere.center.set(b.x,b.y+4,b.z)
        sphere.radius=hulls[kind].length+(d<900?70:50)
        if(!frustum.intersectsSphere(sphere))continue
        const far=d>nearLimit+(kind==='motorboat'?0:120)
        visiblePools.add('boat-'+kind+(far?'-far':''))
        if(d<900)anyWake=true
        if(nightPower.value>.001)anyLamp=true
      }
      fleet.group.visible=visiblePools.size>0
      if(fleet.group.visible){
        for(const child of fleet.group.children){
          if(child.name.startsWith('boat-'))child.visible=visiblePools.has(child.name)
          else if(child.name==='boat-wakes')child.visible=anyWake
          else if(child.name==='navigation-lights')child.visible=anyLamp
        }
      }
      const heliLimit=flying||craft.active==='heli'?Infinity:device.mobile?260:450
      for(const child of craft.group.children){
        if(child.name!=='helicopter'||!child.visible)continue
        if(!seenHelis.has(child)){
          seenHelis.add(child)
          child.traverse(o=>{if(o instanceof Mesh&&o.castShadow)shadowCasters.add(o)})
        }
        const d=Math.hypot(child.position.x-cx,child.position.y-cy,child.position.z-cz)
        sphere.center.set(child.position.x,child.position.y+2,child.position.z)
        sphere.radius=12
        const own=craft.active==='heli'&&d<35
        const inView=own||frustum.intersectsSphere(sphere)
        const show=own||d<=heliLimit&&(inView||d<=behindShadowRange)
        child.visible=show
        const cast=show&&d<=shadowRange&&(inView||d<=behindShadowRange)
        child.traverse(o=>{if(shadowCasters.has(o))o.castShadow=cast})
      }
      if(flying&&!aerial){
        aerial=new AerialCity(world,air);scene.add(aerial.group)
        void openCountry().catch(error=>console.error('country',error))
      }
      const height=flying?camera.position.y-world.height(camera.position.x,camera.position.z):0
      sky.aloft=smooth((height-14)/56)
      if(!aerial)return
      // The rotor needs five seconds to spin up, enough to build the mesh.
      aerial.load(dt?2:0)
      grounded=flying?0:grounded+dt
      // Phones give the memory back soon after the flight.
      if(device.mobile&&grounded>20){aerial.dispose();aerial=undefined;closeCountry();closeLamps();strength=0;return}
      const open=sky.weather==='Clear'||sky.weather==='Overcast'
      strength=aerial.ready&&open?smooth((height-16)/30):0
      aerial.frame(camera,()=>district.detailed(),k=>district.pages.has(k),district.casters,strength,device.mobile?2400:this.wide?9000:4390)
      if(flying&&!lamps&&nightPower.value>.004&&now>retry){
        // Try again in a while if the file does not arrive.
        retry=now+30000
        void lightCity(aerial).catch(error=>console.error('lamps',error))
      }
      lamps?.show(open?sky.aloft:0,device.mobile?2400:this.wide?9000:4390)
      country?.show(open&&this.wide?sky.aloft:0,uploads-->0)
    }
  }
}
