import {damArrival} from './damba.ts'
import quarterViews from '../qa/quarterViews.json'
import {glassMaterial} from './masonry.ts'
import {windowProbes} from './reflections.ts'
import {localColor,localNormal} from './surfaceLayers.ts'
import {optics} from './optics.ts'
import {cockpit} from './vehicle.ts'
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
  await Promise.all([localColor.ready,localNormal.ready])
  const canvas=document.querySelector<HTMLCanvasElement>('#game')!
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.065,1580)
  const world=new World(survey),city=world.city,sky=new Atmosphere(scene),district=new District(world,scene),player=new Player(world)
  function resize(){
    cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,[.78,1.13,1.65][sky.quality],Math.sqrt(4300000/(innerWidth*innerHeight))))
    renderer.setSize(innerWidth,innerHeight,false)
  }
  resize();window.addEventListener('resize',resize)
  function jump(p:Place,view?:{yaw:number;pitch:number;fov:number}){
    if(p.id==='damba'&&(!view||view===damArrival)){
      const {x,z,yaw}=damArrival
      p={...p,p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]}
      view=damArrival
    }
    // Populate the destination before resolving its street furniture collisions.
    district.update(...p.p,Math.atan2(p.target[0]-p.p[0],p.p[1]-p.target[1]),sky.quality)
    district.load();player.place(p)
    if(view){player.yaw=view.yaw;player.pitch=view.pitch}
    cam.fov=view?.fov??62;cam.updateProjectionMatrix()
  }
  scene.add(landmarks(world))
  player.obstacle=(x,z,r)=>district.obstacle(x,z,r)||landmarkObstacle(x,z,r,player.y)
  // Load the home cell only after the static and streamed collision queries are live.
  // Gallery links refer to reviewed, walkable poses. Only use a known id
  // and keep a human eye height even for the low TV camera comparison.
  const key=location.hash.slice(1)
  const view=quarterViews.find(v=>v.id===key)
  const nearby=view&&(view.z< -350||view.id.startsWith('route-'))?'april':'home'
  const arrival=city.places.find(p=>p.id===key)??city.places.find(p=>p.id===nearby)??city.places[0]
  if(view){
    const {x,z,yaw}=view
    sky.hour=view.hour
    if(view.weather==='Overcast')sky.weather='Overcast'
    sky.set()
    jump({...arrival,p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]},view)
  }else jump(arrival)
  const interior=cockpit(scene),draw=optics(renderer,cam,scene)
  const refreshGlass=windowProbes(renderer,scene,world,glassMaterial)
  const ui=new Controls(player,sky,jump,resize,arrival)
  let last=performance.now(),frames=0
  const stats={frames:0,dt:0,draws:0,triangles:0}
  function render(now:number){
    const elapsed=(now-last)/1000;last=now
    const p=player;ui.frame(clamp(elapsed,0,.10),now)
    if(cam.fov!==62&&(p.drive||Math.abs(p.speed)+Math.abs(p.side)>.1)){
      cam.fov=62;cam.updateProjectionMatrix()
    }
    district.update(p.x,p.z,p.yaw,sky.quality);district.load(5)
    const bob=p.drive?0:Math.min(1,Math.hypot(p.side,p.speed))*.029*Math.sin(p.stride)
    const tilt=p.drive?clamp((world.ground(p.x+Math.sin(p.yaw)*2,p.z-Math.cos(p.yaw)*2,p.y)-p.y)/2,-.21,.21):0
    cam.position.set(p.x,p.y+(p.drive?1.27:1.64)+bob,p.z)
    interior(p,cam.position,tilt)
    cam.rotation.set(p.pitch+tilt,-p.yaw-p.view,p.drive?-p.steer*p.speed*.002:0,'YXZ')
    sky.frame(cam.position,now*.001,p.drive,p.yaw,tilt,district.lamps)
    refreshGlass(cam.position,sky,district.queue.length===0)
    draw(sky.quality)
    stats.frames=++frames;stats.dt=elapsed;stats.draws=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles
    if(frames===2)document.getElementById('loading')?.remove()
    requestAnimationFrame(render)
  }
  if(location.search.includes('qa'))Object.assign(window,{sim:{city,district,world,player,ui,jump,cam,renderer,stats,sky,resize}})
  requestAnimationFrame(render)
}
start().catch(err=>{document.getElementById('loading')!.textContent='Could not start. '+err.message;console.error(err)})
