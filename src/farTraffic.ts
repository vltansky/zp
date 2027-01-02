import * as T from 'three'
import {lateral} from './traffic.ts'
import {lightBlend,nightPower} from './lampGlow.ts'
import {uploadFrom0} from './instanceTint.ts'
import {random,type World} from './geography.ts'
import type {Lane} from './trafficLanes.ts'
import type {DeviceBudget} from './deviceProfile.ts'

// Cars beyond the simulated ones, as a view down Sobornyi or across the dam
// needs. They are pictures only: no collisions, signals or network packets.
// A car is a phase and a speed on a fixed line; the vertex shader places it.

// Traffic is seeded within 275 m and dropped at 338 m. Distant cars fade in
// across the same band, so neither tier leaves a gap nor pops near the player.
export const handover={near:240,far:340}
// Metres between the stored points of a line, and between cars along it.
const step=14,spacing=68
// Lines end at a junction or the map edge. Cars fade over this many metres.
const tail=42
const width=256
// Seconds and metres between refreshes of the visible set. Between them the
// clock is the only thing that changes.
const refresh={seconds:1.5,metres:40}
const major=/^(primary|secondary)(_link)?$/

export type FarLine={start:number;steps:number;speed:number}
// x, y, z and half the distance between two parallel lanes, per point.
export type FarRoads={points:Float32Array;lines:FarLine[]}
export type FarCars={count:number;line:Uint16Array;phase:Float32Array;side:Int8Array;seed:Float32Array}

const smooth=(a:number,b:number,v:number)=>{
  const t=Math.max(0,Math.min(1,(v-a)/(b-a)))
  return t*t*(3-2*t)
}
// Share of a distant car drawn `d` metres from the player. The shader repeats
// this. Pixels are dropped instead of blended, so nothing needs sorting.
export const farShare=(d:number,reach:number)=>smooth(handover.near,handover.far,d)*(1-smooth(reach*.82,reach,d))

// Phones get fewer cars over a shorter view, and none on the low preset or
// after a lost context. The haze of the low preset hides them on desktop too,
// except across the river.
export function farBudget(device:Pick<DeviceBudget,'mobile'>,quality:number,recovering=false){
  if(recovering||device.mobile&&!quality)return {cars:0,reach:0}
  return device.mobile?{cars:quality>1?110:80,reach:900}:{cars:[120,260,340][quality],reach:1500}
}

// Follow each major road as far as it goes straight on. A line may leave the
// class for a junction piece only through a mapped link.
export function* farRoads(world:World,lanes:Lane[]):Generator<void,FarRoads>{
  const open=new Set(lanes.filter(l=>major.test(l.road.type)&&!l.routeOnly))
  const entered=new Set<Lane>()
  for(const l of open)for(const k of l.next)if(open.has(k)&&l.u*k.u+l.v*k.v>.5)entered.add(k)
  const points:number[]=[],lines:FarLine[]=[]
  // True starts first. What is left afterwards are closed loops.
  for(const first of [...open].sort((a,b)=>Number(entered.has(a))-Number(entered.has(b)))){
    if(!open.has(first))continue
    const run:Lane[]=[]
    let length=0
    for(let l:Lane|undefined=first;l;l=l.next.find(k=>open.has(k)&&k.u*run.at(-1)!.u+k.v*run.at(-1)!.v>.5)){
      open.delete(l);run.push(l);length+=l.len
    }
    if(length<tail*4)continue
    const start=points.length/4,steps=Math.floor(length/step)
    let lane=0,before=0
    for(let i=0;i<=steps;i++){
      const s=i*step
      while(s>before+run[lane].len&&lane<run.length-1)before+=run[lane++].len
      const l=run[lane],at=Math.min(l.len,s-before)
      // Seeds 5 and 6 pick the two lanes of any road wide enough for two.
      const a=lateral(l,5,undefined,at),b=lateral(l,6,undefined,at),side=(a+b)/2
      const x=l.a[0]+l.u*at-l.v*side,z=l.a[1]+l.v*at+l.u*side
      const y=l.road.bridge?world.ground(x,z,undefined,true):world.height(x,z)
      points.push(x,y,z,(b-a)/2)
    }
    lines.push({start,steps,speed:run.reduce((v,l)=>v+l.limit*l.len,0)/length*.84})
    yield
  }
  return {points:new Float32Array(points),lines}
}

// Every car of a line has the line's speed, so none can drive through another.
export function farCars({lines}:FarRoads):FarCars{
  const line:number[]=[],phase:number[]=[],side:number[]=[],seed:number[]=[]
  lines.forEach((l,i)=>{
    const rnd=random(l.start*31+7),n=Math.floor(l.steps*step/spacing)
    for(let k=0;k<n;k++){
      line.push(i);phase.push((k+rnd()*.62)/n*l.steps)
      side.push(rnd()<.5?-1:1);seed.push(rnd())
    }
  })
  return {count:line.length,line:Uint16Array.from(line),phase:Float32Array.from(phase),side:Int8Array.from(side),seed:Float32Array.from(seed)}
}
// Where a car is along its line, in stored steps.
export const farAt=(l:FarLine,phase:number,time:number)=>(phase+l.speed/step*time)%l.steps

// Nearest cars first, up to `limit`. Returns the reach that holds them all, so
// a crowded centre thins out by fading instead of cutting cars off.
export function pickFar(roads:FarRoads,cars:FarCars,time:number,x:number,z:number,reach:number,limit:number,out:number[]){
  const {points,lines}=roads,near=handover.near-refresh.metres-60,far=reach+refresh.metres+60
  const found:[range:number,car:number][]=[]
  for(let i=0;i<cars.count;i++){
    const l=lines[cars.line[i]],k=(l.start+Math.floor(farAt(l,cars.phase[i],time)))*4
    const dx=points[k]-x,dz=points[k+2]-z,d=dx*dx+dz*dz
    if(d>near*near&&d<far*far)found.push([d,i])
  }
  out.length=0
  if(found.length>limit){
    found.sort((a,b)=>a[0]-b[0]).length=limit
    if(limit)reach=Math.min(reach,Math.sqrt(found[limit-1][0]))
  }
  for(const [,i] of found)out.push(i)
  return reach
}

// A saloon from bumper to bumper along +X: sill, body and a tapered cabin.
// White takes the car's own colour. Nothing smaller survives 240 m.
function silhouette(){
  const position:number[]=[],normal:number[]=[],color:number[]=[]
  const box=(l:number,r:number,y0:number,y1:number,half:number,shade:number,taper=0)=>{
    const g=new T.BoxGeometry(1,1,1).toNonIndexed(),p=g.attributes.position
    // The underside is never seen from the street.
    for(let i=0;i<p.count;i++){
      const top=p.getY(i)>0
      p.setXYZ(i,p.getX(i)>0?r-(top?taper:0):l+(top?taper*.7:0),top?y1:y0,p.getZ(i)*2*(half-(top?taper*.22:0)))
    }
    g.computeVertexNormals()
    const n=g.attributes.normal
    for(let i=0;i<p.count;i++){
      if(n.getY(i-i%3)<-.9)continue
      position.push(p.getX(i),p.getY(i),p.getZ(i));normal.push(n.getX(i),n.getY(i),n.getZ(i))
      const roof=taper&&n.getY(i)>.9?1:shade
      color.push(roof,roof,roof)
    }
  }
  box(-2,2,.08,.42,.78,.03)
  box(-2.05,2.05,.36,.88,.83,1)
  box(-1.75,1,.88,1.42,.74,.05,.62)
  return {position:new T.Float32BufferAttribute(position,3),normal:new T.Float32BufferAttribute(normal,3),color:new T.Float32BufferAttribute(color,3)}
}

const place=`
  uniform sampler2D farRoad;
  uniform float farTime,farReach;
  uniform vec2 farPlayer;
  // First point, steps, phase in steps, steps per second.
  attribute vec4 farRun;
  // Lane, then length, height and width.
  attribute vec4 farBody;
  vec3 farAhead,farRight;
  vec4 farPoint(float s){
    s=clamp(s,0.,farRun.y-.001);
    int k=int(farRun.x+floor(s));
    return mix(texelFetch(farRoad,ivec2(k%${width},k/${width}),0),
      texelFetch(farRoad,ivec2((k+1)%${width},(k+1)/${width}),0),fract(s));
  }
  // The middle of the car on the road. Returns how much of it is drawn.
  float farPlace(out vec3 centre){
    float s=mod(farRun.z+farRun.w*farTime,farRun.y);
    vec4 nose=farPoint(s+${(1.4/step).toFixed(4)}),rear=farPoint(s-${(1.4/step).toFixed(4)});
    farAhead=normalize(nose.xyz-rear.xyz);
    farRight=normalize(vec3(-farAhead.z,0.,farAhead.x));
    centre=(nose.xyz+rear.xyz)*.5+farRight*(nose.w+rear.w)*.5*farBody.x;
    float d=distance(centre.xz,farPlayer),end=min(s,farRun.y-s)*${step.toFixed(1)};
    return smoothstep(${handover.near.toFixed(1)},${handover.far.toFixed(1)},d)*(1.-smoothstep(farReach*.82,farReach,d))
      *smoothstep(0.,${tail.toFixed(1)},end)
      // A free camera may stand far from the player. Keep plain boxes off its lens.
      *smoothstep(70.,130.,distance(centre,cameraPosition));
  }`

// Same street mix as the simulated cars, without the per-model wear.
const paints=[0xeeede8,0xeeede8,0xeeede8,0x9fa3a6,0x9fa3a6,0x4a4d52,0x1d1e21,0x1d1e21,0x6e1a22,0x1f2f4a,0xc9b991,0x5d84a3].map(n=>new T.Color(n))

export function* farTraffic(world:World,lanes:Lane[],capacity:number){
  const roads=yield* farRoads(world,lanes)
  const cars=farCars(roads)
  yield
  const rows=Math.max(1,Math.ceil(roads.points.length/4/width)),texels=new Float32Array(rows*width*4)
  texels.set(roads.points)
  const map=new T.DataTexture(texels,width,rows,T.RGBAFormat,T.FloatType)
  map.needsUpdate=true
  const buffer=(size:number)=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*size),size)
    a.setUsage(T.DynamicDrawUsage)
    return a
  }
  // Both draws read the same three buffers.
  const run=buffer(4),body=buffer(4),paint=buffer(3)
  const geometry=(shape:Record<string,T.BufferAttribute>)=>{
    const g=new T.InstancedBufferGeometry()
    for(const [name,a] of Object.entries(shape))g.setAttribute(name,a)
    g.setAttribute('farRun',run);g.setAttribute('farBody',body);g.setAttribute('farPaint',paint)
    g.instanceCount=0
    return g
  }
  const uniforms={farRoad:{value:map},farTime:{value:0},farReach:{value:0},farPlayer:{value:new T.Vector2()}}
  const enamel=new T.MeshLambertMaterial({vertexColors:true})
  enamel.customProgramCacheKey=()=>'far-traffic'
  enamel.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=(place+'\nattribute vec3 farPaint;\nvarying float farShown;\n'+shader.vertexShader)
      .replace('#include <color_vertex>','#include <color_vertex>\nif(color.r>.9)vColor.rgb*=farPaint;')
      .replace('#include <beginnormal_vertex>',`
        vec3 farCentre;
        farShown=farPlace(farCentre);
        vec3 farUp=cross(farRight,farAhead);
        vec3 objectNormal=farAhead*normal.x+farUp*normal.y+farRight*normal.z;`)
      .replace('#include <begin_vertex>',`
        vec3 transformed=farCentre+farAhead*position.x*farBody.y+farUp*position.y*farBody.z+farRight*position.z*farBody.w;`)
      .replace('#include <project_vertex>',`#include <project_vertex>
        if(farShown<=0.)gl_Position=vec4(0.,0.,2.,1.);`)
    shader.fragmentShader=('varying float farShown;\n'+shader.fragmentShader).replace('#include <color_fragment>',`
      #include <color_fragment>
      if(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=farShown)discard;`)
  }
  const bodies=new T.Mesh(geometry(silhouette()),enamel)
  bodies.name='Distant traffic'
  // Two white lamps in front, two red ones behind. `lamp` is the side of the car.
  const lampMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,...lightBlend,fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...uniforms,night:nightPower,farPixels:{value:1}},
    vertexShader:place+`
      uniform float night,farPixels;
      #ifdef FOG_EXP2
        uniform float fogDensity;
      #endif
      varying vec3 light;
      varying float farSize;
      void main(){
        vec3 centre;
        float shown=farPlace(centre);
        vec3 lamp=centre+farAhead*position.x*farBody.y+farRight*position.z*farBody.w+vec3(0.,position.y*farBody.z,0.);
        vec4 p=modelViewMatrix*vec4(lamp,1.);
        float reach=length(p.xyz),front=sign(position.x);
        // A lamp shines along its own axis, so the far side of a car is dark.
        float face=smoothstep(.05,.6,front*dot(farAhead,normalize(cameraPosition-lamp)));
        shown*=face*night;
        if(shown<=.002){gl_Position=vec4(0.,0.,2.,1.);gl_PointSize=1.;return;}
        // Never smaller than 1.5 pixels, or a lamp blinks between samples.
        // The light it would have lost to the smaller area is taken off instead.
        float size=(front>0.?.95:.72)*farPixels*abs(projectionMatrix[1][1])*.5/reach;
        farSize=max(size,1.5);
        gl_PointSize=farSize;
        light=(front>0.?vec3(1.,.87,.66)*2.6:vec3(1.,.002,.001)*.95)*shown*pow(size/farSize,1.2);
        #ifdef FOG_EXP2
          // A point of light carries farther through haze than the car around it.
          light*=exp(-fogDensity*reach*.7);
        #endif
        // Past the car's own body and the depth steps of a kilometre away.
        p.xyz*=1.-min(3.,reach*.2)/reach;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 light;
      varying float farSize;
      void main(){
        vec2 disk=gl_PointCoord*2.-1.;
        // A lamp of a pixel or two has no shape to draw.
        float glow=mix(1.,1.35*exp(-3.2*dot(disk,disk)),smoothstep(1.5,3.,farSize));
        gl_FragColor=vec4(light*glow,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const lamps=new T.Points(geometry({position:new T.Float32BufferAttribute([2.08,.66,-.56,2.08,.66,.56,-2.08,.74,-.6,-2.08,.74,.6],3)}),lampMaterial)
  lamps.name='Distant lamps'
  const size=new T.Vector2()
  lamps.onBeforeRender=renderer=>{
    lampMaterial.uniforms.farPixels.value=renderer.getRenderTarget()?.height??renderer.getDrawingBufferSize(size).y
    lampMaterial.uniformsNeedUpdate=true
  }
  const group=new T.Group()
  group.add(bodies,lamps)
  // The shader moves the cars, so Three has no bounds to cull by.
  for(const o of group.children)o.frustumCulled=false
  const chosen:number[]=[],color=new T.Color()
  let clock=0,since=Infinity,goal=0,budgeted=-1
  const at=new T.Vector2(Infinity,Infinity)
  function stage(x:number,z:number,limit:number,reach:number){
    goal=pickFar(roads,cars,clock,x,z,reach,Math.min(limit,capacity),chosen)
    chosen.forEach((i,n)=>{
      const l=roads.lines[cars.line[i]],k=cars.seed[i]
      run.setXYZW(n,l.start,l.steps,farAt(l,cars.phase[i],clock),l.speed/step)
      // One in nine is a van or a minibus.
      const van=k<.11
      body.setXYZW(n,cars.side[i],van?1.3:.94+.1*(k*7%1),van?1.5:1,van?1.16:1)
      color.copy(van?paints[0]:paints[Math.floor(k*997%1*paints.length)])
      paint.setXYZ(n,color.r,color.g,color.b)
    })
    for(const o of [bodies,lamps])o.geometry.instanceCount=chosen.length
    if(chosen.length)for(const a of [run,body,paint])uploadFrom0(a,chosen.length*a.itemSize)
    since=0;at.set(x,z)
  }
  return {
    group,roads,cars,uniforms,
    get count(){return chosen.length},
    // `x`, `z` is where the simulated traffic is centred.
    frame(dt:number,x:number,z:number,{cars:limit,reach}:ReturnType<typeof farBudget>,shown=true){
      clock+=dt;since+=dt
      group.visible=shown&&limit>0
      if(!group.visible)return
      const moved=Math.hypot(x-at.x,z-at.y)
      if(since>=refresh.seconds||moved>=refresh.metres||budgeted!==limit)stage(x,z,limit,reach)
      // After a jump or a new preset there is nothing to ease from.
      const cut=moved>handover.near||budgeted!==limit
      budgeted=limit
      uniforms.farReach.value+=(goal-uniforms.farReach.value)*(cut?1:1-Math.exp(-dt*1.5))
      uniforms.farTime.value=since
      uniforms.farPlayer.value.set(x,z)
      bodies.visible=chosen.length>0
      lamps.visible=bodies.visible&&nightPower.value>.03
    }
  }
}
export type FarTraffic=ReturnType<typeof farTraffic> extends Generator<void,infer R>?R:never
