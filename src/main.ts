import {signalTime} from './signalHeads.ts'
import {period} from './signalPlan.ts'
import {Traffic} from './traffic.ts'
import {movingCars} from './movingCars.ts'
import layerViews from '../qa/layerViews.json'
import {damArrival} from './damba.ts'
import quarterViews from '../qa/quarterViews.json'
import {glassMaterial} from './masonry.ts'
import {windowProbes} from './reflections.ts'
import {localColor,localNormal} from './surfaceLayers.ts'
import {optics} from './optics.ts'
import {followCamera} from './followCamera.ts'
import {walker} from './walker.ts'
import {lada2107} from './lada2107.ts'
import {Controls} from "./control.ts"
import {landmarks,landmarkObstacle} from "./landmarks.ts"
import * as T from 'three'
import {World,clamp} from './geography.ts'
import {Player} from './motion.ts'
import {District} from './stream.ts'
import {Atmosphere} from './light.ts'
import type {City,Place} from './types.ts'
async function start(){
  const bytes=Uint8Array.from(atob(document.getElementById('data')!.textContent!),ch=>ch.charCodeAt(0))
  const input=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const survey:City=await new Response(input).json()
  // Both arrays are shared by all foreground terrain pages. Finish decoding
  // before the first draw to avoid sampling uninitialised material layers.
  const [lada,pedestrian]=await Promise.all([lada2107(),walker(),localColor.ready,localNormal.ready])
  const canvas=document.querySelector<HTMLCanvasElement>('#game')!
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.065,1580)
  const world=new World(survey),city=world.city,sky=new Atmosphere(scene,renderer.capabilities.maxTextureSize),district=new District(world,scene),player=new Player(world)
  function resize(){
    cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,[.78,1.13,1.65][sky.quality],Math.sqrt(4300000/(innerWidth*innerHeight))))
    renderer.setSize(innerWidth,innerHeight,false)
  }
  resize();window.addEventListener('resize',resize)
  const params=new URLSearchParams(location.search)
  const referenceCapture=params.has('qa')&&params.has('reference')
  const traffic=new Traffic(world,(x,z,r)=>district.obstacle(x,z,r)||landmarkObstacle(x,z,r,world.ground(x,z)))
  const fleet=movingCars(world,traffic,lada.car)
  scene.add(fleet.group)
  let seeded=false
  let reference=false
  function jump(p:Place,view?:{yaw:number;pitch:number;fov:number}){
    if(p.id==='damba'&&(!view||view===damArrival)){
      const {x,z,yaw}=damArrival
      p={...p,p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]}
      view=damArrival
    }
    // Populate the destination before resolving its street furniture collisions.
    // Clear the old region before finding a free arrival. Seed again
    // only after the player has settled, including the initial car toggle.
    traffic.cars=[];seeded=false
    district.update(...p.p,Math.atan2(p.target[0]-p.p[0],p.p[1]-p.target[1]),sky.quality)
    district.load();player.place(p)
    if(view){player.yaw=view.yaw;player.pitch=view.pitch}
    pedestrian.resetHeading(player.yaw)
    reference=!!view
    cam.fov=view?.fov??62;cam.updateProjectionMatrix()
  }
  scene.add(landmarks(world))
  player.obstacle=(x,z,r)=>district.obstacle(x,z,r)||landmarkObstacle(x,z,r,player.y)||traffic.obstacle(x,z,r)
  // Load the home cell only after the static and streamed collision queries are live.
  // Gallery links refer to reviewed, walkable poses. Only use a known id
  // and keep a human eye height even for the low TV camera comparison.
  const key=location.hash.slice(1)
  const layer=layerViews.find(v=>v.id===key&&city.details?.some(d=>d.id===v.ref))
  const view=quarterViews.find(v=>v.id===key)??layer
  const nearby=view&&(view.z< -350||view.id.startsWith('route-'))?'april':'home'
  // Survey links use the nearest existing map selection. They do not replace
  // the home's default spawn or create unverified new landmark entries.
  const range=(p:Place)=>layer?Math.hypot(p.p[0]-layer.x,p.p[1]-layer.z):Infinity
  const arrival=layer?city.places.reduce((a,b)=>range(a)<range(b)?a:b):
    city.places.find(p=>p.id===key)??city.places.find(p=>p.id===nearby)??city.places[0]
  if(view){
    const {x,z,yaw}=view
    sky.hour=view.hour
    if('weather' in view&&view.weather==='Overcast')sky.weather='Overcast'
    sky.set()
    jump({...arrival,p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]},view)
  }else{
    jump(arrival)
    // An unlinked visit starts with the car on the home street. Linked
    // destinations and reference captures retain their authored arrival.
    if(!key&&!referenceCapture)player.toggle()
  }
  const frameCamera=followCamera(cam),draw=optics(renderer,cam,scene)
  scene.add(lada.car,pedestrian.body)
  const glazing=windowProbes(renderer,scene,world,glassMaterial,[pedestrian.body,lada.car,sky.drops,fleet.group])
  const ui=new Controls(player,sky,jump,resize,arrival)
  let last=performance.now(),frames=0
  const stats={frames:0,dt:0,draws:0,triangles:0}
  function render(now:number){
    const elapsed=(now-last)/1000;last=now
    const p=player,dt=clamp(elapsed,0,.10),x=p.x,z=p.z
    ui.frame(dt,now)
    // Curated photo angles stay fixed until gameplay resumes.
    if(reference&&(p.drive||Math.abs(p.speed)+Math.abs(p.side)>.1||Math.abs(p.vertical)>.15)){
      reference=false
      cam.fov=62;cam.updateProjectionMatrix()
    }
    district.update(p.x,p.z,p.yaw,sky.quality);district.load(5)
    if(ui.traffic){
      if(!seeded){traffic.reset(p);seeded=true}
      else if(!ui.paused&&!referenceCapture){
        const n=Math.ceil(dt/.04)
        for(let i=0;i<n;i++)traffic.frame(p,dt/n,sky.weather==='Rain')
      }
    }else if(seeded){traffic.cars=[];seeded=false}
    // Keep the same phase clock when traffic is disabled. Paused and
    // reference frames remain frozen, including newly streamed signals.
    if(world.signals){
      if(!ui.traffic&&!ui.paused&&!referenceCapture)world.signals.time=(world.signals.time+dt)%period
      signalTime.value=world.signals.time
    }
    const tilt=p.drive?clamp((world.ground(p.x+Math.sin(p.yaw)*2,p.z-Math.cos(p.yaw)*2,p.y)-p.y)/2,-.21,.21):0
    const obscured=frameCamera(p,referenceCapture||reference)
    pedestrian.frame(p,!obscured,dt,p.x-x,p.z-z)
    lada.frame(p,!obscured,dt,tilt)
    sky.frame(cam.position,now*.001,p.drive,p.yaw,tilt,district.lamps,district.shadowRevision,
      pedestrian.body.visible||lada.car.visible||traffic.cars.length>0&&!referenceCapture&&!ui.paused)
    fleet.update(cam)
    glazing.refresh(cam.position,sky,district.queue.length===0)
    draw(sky.quality)
    stats.frames=++frames;stats.dt=elapsed;stats.draws=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles
    if(frames===2)document.getElementById('loading')?.remove()
    requestAnimationFrame(render)
  }
  if(location.search.includes('qa'))Object.assign(window,{sim:{traffic,fleet,glazing,city,district,world,player,ui,jump,cam,renderer,stats,sky,resize,car:lada.car,walker:pedestrian}})
  requestAnimationFrame(render)
}
start().catch(err=>{document.getElementById('loading')!.textContent='Could not start. '+err.message;console.error(err)})
