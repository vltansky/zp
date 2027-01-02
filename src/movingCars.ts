import {tuningOf} from './carTuning.ts'
import {carIndex} from './carChoice.ts'
import {tunedMaterial} from './tuningFinish.ts'
import {district} from './districtBadge.ts'
import {longBody} from './bulk.ts'
import {bikeLean,bikeModel} from './motorcycle.ts'
import {motorcycleBody,supportLeg} from './motorcycleBody.ts'
import {responseModel} from './response.ts'
import {responseDetail} from './responseDetail.ts'
import {responseBody,roofLights} from './responseBody.ts'
import type {Player} from './motion.ts'
import type {VehicleMotion} from './vehicleMotion.ts'
import {enamels,glassCar} from './trafficGlass.ts'
import {isVipModel,vipBody,type VipModel} from './vipBodies.ts'
import {movingModel,markLift,WheelSupport,type Surface,tracks,trafficCarPose,trafficCarPoseFast,vehiclePose} from './vehiclePose.ts'
import type {Riders} from './seated.ts'
import {busFleetSteps} from './busFleet.ts'
import {contactBack,trolleyAxles,trolleyLength} from './trolleybusBody.ts'
import {wireLateral} from './trolleyContact.ts'
import {tramFleet} from './tramFleet.ts'
import {tramPose} from './tramPose.ts'
import {cabin} from './cabin.ts'
import type {Tram,Trams} from './trams.ts'
import {contact,contactStrength} from './contact.ts'
import {blurAmount,spinSpeed} from './wheelBlur.ts'
import * as T from 'three'
import type {HiddenDraws} from './hiddenDraws.ts'
import {growPool,recolor,rematrix,rewear,writeMatrix} from './instanceTint.ts'
import {finish} from './startupWork.ts'
import {fitFinish} from './carFinish.ts'
import {buildFleet} from './vehicleLod.ts'
import VehicleWorker from './vehicleWorker.ts?worker&inline'
import {trafficModel} from './streetFleet.ts'
import type {Motorist,Traffic} from './traffic.ts'
import type {World} from './geography.ts'
import {lightBlend,nightPower} from './lampGlow.ts'
import {TierMemory,farthest,screenRange} from './vehicleLod.ts'
import {eachParked,parkedModel,parkedPose,parkedSupport,parkedCurvature,type Parked} from './vehicle.ts'
import type {tyreTracks} from './tyreTracks.ts'
import {released,type Loose} from './looseCars.ts'
import {flashing,winking,indicator,lampFits,reversing,trafficLamps} from './trafficLamps.ts'
import {device} from './deviceProfile.ts'
import {standIns,type StandInCar} from './peerCrowd.ts'
import {personalPlate} from './plateMaterial.ts'
import {plateDigits} from './personalPlate.ts'
import {coatOf,hexOf} from './carCoat.ts'
import type {LoadProfile} from './adaptiveLoad.ts'
import {materialVariant} from './materialVariant.ts'
import {shadowLayer} from './shadowProxy.ts'
import {damp} from './wetness.ts'

// Zaporizhzhia street mix around 2015: white and silver dominate, then dark
// and faded Soviet enamels. Repeats weight the common shades.
// Parked cars drawn at once and their reach; pages farther out keep only
// their contact shadows.
// After dark an unlit car a hundred metres off is lost in the street.
// Handhelds cap parked count, decal reach and LOD scale to stay within the
// mobile draw-call and triangle budget while keeping desktop visuals identical.
const parkedLimit=device.mobile?36:90,parkedRange=device.mobile?85:120,parkedAfterDark=device.mobile?70:105
const tyreRange=device.mobile?22:36,busAxleRange=device.mobile?24:40
const movingLodScale=device.mobile?1.25:1
// Cars of one kind that a pool holds before it first grows.
const firstCars=4
const colors=[0xefeee9,0xefeee9,0xe9e7df,0xa9adb0,0x4a4d52,0x1d1e21,0x3b2437,0x6e1a22,
  0x8a2a28,0x1f2f4a,0x2b5a63,0xc9b991,0x3d4a32,0x5d84a3,0xb2451f,0xd8c88a].map(n=>new T.Color(n))
// The Nexia and the Octavia are of the 2000s. On the August 2016 panoramas such
// cars are white, silver, black or blue, with hardly a Soviet enamel among them.
const recent=[0xf2f2ef,0xf2f2ef,0xf2f2ef,0xf2f2ef,0xa9adb0,0xa9adb0,0xa9adb0,0x4a4d52,
  0x4a4d52,0x141518,0x141518,0x141518,0x1f2f4a,0x1c3c92,0x5d84a3,0x6e1a22].map(n=>new T.Color(n))
const paintOf=(model:number,paint:number)=>{
  if(model===11||model===12)return recent[0]
  if(isVipModel(model))return enamels[model-7]
  const list=model===3||model===6||model===10?recent:colors
  return list[Math.floor(paint*list.length)%list.length]
}
const warm=new T.Color(1,.81,.47),brakeRed=new T.Color(1,.09,.05)
const proxyMask=1<<shadowLayer
// On 390px phones tier 1 (8mm) and tier 2 (18mm) are sub-pixel indistinguishable
// past 14 m; collapsing tier 1 into tier 2 halves active fleet LOD pool splits
// while keeping full tier 0 detail on every close vehicle.
const mobileTier=(t:number)=>device.mobile&&t===1?2:t
const transform=new T.Matrix4(),pose=new T.Matrix4()
function trackBody(motion:VehicleMotion,body:object,model:number,range:number){
  const {head,tail}=lampFits[model]
  motion.track(body,pose,range,Math.max(head[0],-tail[0][0])+.12,model===12?2.56:1.62,tracks[model][2]+.18)
}
const white=new T.Color(0xffffff),tint=new T.Color(),grey=new T.Color(),ownPaint=new T.Color()
// Base wear by traffic model: the Soviet fleet is mostly 20-40 years old,
// the Nexias and Octavias are newer (order of `fleet` below).
const ageing=[.55,.42,.56,.22,.6,.68,.15,.72,.76,.25,.18,.06,.14,.1,.04,.04]
const hash=(a:number,b:number)=>{const h=Math.sin(a*127.1+b*311.7)*43758.5453;return h-Math.floor(h)}
function carWear(model:number,a:number,b:number){
  if(isVipModel(model))return ageing[model]
  return T.MathUtils.clamp(ageing[model]+(hash(a,b)-.5)*.7,0,1)
}
// Weathered enamel is chalkier and duller. This tint shows the wear before
// (and alongside) the paint shader reading the `carWear` attribute.
function weathered(out:T.Color,color:T.Color,wear:number){
  const l=color.r*.3+color.g*.59+color.b*.11
  grey.setRGB(l*1.03,l,l*.9)
  return out.copy(color).lerp(grey,wear*.2).multiplyScalar(1-wear*.1)
}
// A dipped lamp throws a narrow fan that is brightest a few metres ahead and
// thins out towards the cutoff. An even ellipse looked like a painted slab.
function dippedFootprint(){
  const w=128,h=64,canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d')!,image=g.createImageData(w,h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=(i+.5)/w,v=Math.abs((j+.5)/h*2-1)
    const half=.26+.7*Math.min(1,u*1.25),across=Math.max(0,1-(v/half)**2)**1.6
    const along=T.MathUtils.smoothstep(u,.07,.3)*Math.max(0,1-u)**1.35
    image.data.set([255,255,255,255*Math.min(1,1.9*across*along)],(j*w+i)*4)
  }
  g.putImageData(image,0,0)
  const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,...lightBlend})
  // The fan is flat and 14 m long, the road is not. Where the road rose through
  // it, the light ended in a hard straight edge. Compare its depth a little
  // closer to the eye, most at the faint far end, so bodies still hide it.
  material.customProgramCacheKey=()=>'dipped-footprint'
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      float fanReach=length(mvPosition.xyz);
      vec4 closer=projectionMatrix*vec4(mvPosition.xyz*(1.-min(mix(.3,1.5,uv.x)/fanReach,.4)),1.);
      if(closer.w>0.&&gl_Position.w>0.)gl_Position.z=closer.z/closer.w*gl_Position.w;`)
  }
  return material
}
const parkedShift=new T.Matrix4(),jitter=new T.Euler(),bodyAngles=new T.Euler()
const sides=[-1,1] as const,coachAxles=[2.17,-1.35] as const,shuttleAxles=[1.78,-1.78] as const
const byRange=(a:[number,Parked,boolean],b:[number,Parked,boolean])=>a[0]-b[0]
// Merges any pending undrawn range so no earlier dirty slice is lost.
function uploadSlice(attribute:T.BufferAttribute,start:number,end:number){
  for(const r of attribute.updateRanges){
    start=Math.min(start,r.start)
    end=Math.max(end,r.start+r.count)
  }
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(start,end-start)
  attribute.needsUpdate=true
}
type PoolState={mesh:T.InstancedMesh;wearAttr?:T.InstancedBufferAttribute;mStart:number;mEnd:number;cStart:number;cEnd:number;wStart:number;wEnd:number}
// Only carFinish/fittingFinish shaders read `carWear` (as `carAge`); every
// coated material sets USE_CLEARCOAT in `coat()` before any pool is created.
const needsWear=(m:T.Material)=>Boolean((m as T.MeshStandardMaterial).defines&&'USE_CLEARCOAT' in (m as T.MeshStandardMaterial).defines!)
export function movingCars(...args:Parameters<typeof fleetSteps>){return finish(fleetSteps(...args))}
export function* fleetSteps(w:World,traffic:Traffic,source:T.Group,riders:Riders,models:T.Group[],aveo:T.Group,buses:T.Group,road:Surface,trams:Trams,tram:T.Group,sharedGlass?:T.MeshStandardMaterial,compile:(o:T.Object3D)=>Promise<void>=async()=>{}){
  const support=new WheelSupport(),resting=parkedSupport(road)
  const group=new T.Group()
  // Fleet pools live at identity; all vehicle transforms are in instanceMatrix.
  group.matrixAutoUpdate=false
  group.matrixWorldAutoUpdate=false
  group.updateMatrixWorld=function(force?:boolean){
    if(force)T.Object3D.prototype.updateMatrixWorld.call(this,true)
  }
  const pools=new Map<T.BufferGeometry,T.InstancedMesh>()
  const poolList:PoolState[]=[],poolState=new Map<T.InstancedMesh,PoolState>()
  // Render meshes that keep receiving shadows may hand casting to a proxy.
  function pool(g:T.BufferGeometry,m:T.Material,parts:number,shadow=true,receive=shadow){
    let batch=pools.get(g)
    if(!batch){
      // Separate instanced and shadow-receiver variants from non-instanced
      // garage/player meshes so shared materials never thrash initMaterial().
      const mat=m===shadeMaterial||m===beamMaterial?m:materialVariant(m,receive?'inst':'inst-noShadow')
      batch=new T.InstancedMesh(g,mat,firstCars*parts)
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      // Stage always supplies colour. Allocate before shader warmup to match the first visible draw.
      batch.setColorAt(0,new T.Color())
      batch.instanceColor!.setUsage(T.DynamicDrawUsage)
      batch.count=0;batch.castShadow=shadow;batch.receiveShadow=receive
      batch.matrixAutoUpdate=false
      batch.matrixWorldAutoUpdate=false
      let wearAttr:T.InstancedBufferAttribute|undefined
      if(needsWear(m)){
        // 0 fresh .. 1 worn, per instance, for the car paint and trim shaders.
        // Each pool has its own geometry, so the attribute is per pool.
        wearAttr=new T.InstancedBufferAttribute(new Float32Array(batch.instanceMatrix.count),1)
        wearAttr.setUsage(T.DynamicDrawUsage)
        g.setAttribute('carWear',wearAttr)
      }
      // The local pool follows the player. A sphere computed at the
      // previous teleport would hide vehicles on the other side of town.
      batch.frustumCulled=false
      const state:PoolState={mesh:batch,wearAttr,mStart:Infinity,mEnd:0,cStart:Infinity,cEnd:0,wStart:Infinity,wEnd:0}
      pools.set(g,batch);poolList.push(state);poolState.set(batch,state);group.add(batch)
    }
    return batch
  }
  // Contact shading in one pool: a broad soft blob, a body-sized core, a
  // tight dark ellipse under each tyre and a thin line under each sill.
  // Instance colour (red) is the opacity of each stamp; see contact.ts.
  const shadeMaterial=contact(true)
  const shade=pool(new T.PlaneGeometry(6.45,3.46).rotateX(-Math.PI/2),shadeMaterial,8,false)
  // Two overlapping soft footprints approximate low beams. Depth testing
  // keeps the light behind bodies and raised kerbs, without point lights.
  const beamMaterial=dippedFootprint()
  const beams=pool(new T.PlaneGeometry(14,4.7).rotateX(-Math.PI/2),beamMaterial,2,false)
  let wear=0,drawProxies=true
  // The player's selected street model shares its geometry with traffic.
  // Give just its plates a separate instance pool, once per model.
  let custom=false,tuning=0
  const plates=new Map<T.InstancedMesh,T.InstancedMesh>()
  // Only changed colours, wear and matrices go to the GPU, sparing uploads per pool.
  const stage=(batch:T.InstancedMesh,m:T.Matrix4,color:T.Color)=>{
    if(!drawProxies&&batch.layers.mask===proxyMask)return
    if(custom&&!Array.isArray(batch.material)&&batch.material.userData.registration){
      const material=personalPlate(batch.material.userData.registration)
      let own=plates.get(batch)
      if(!own){
        own=pool(batch.geometry.clone(),material,1,false,false)
        plates.set(batch,own)
      }
      batch=own
    }
    if(tuning&&batch.material instanceof T.MeshStandardMaterial&&(batch.userData.rimSurface||batch.material.userData.carPane)){
      const material=tunedMaterial(batch.material,!!batch.userData.rimSurface,tuning)
      if(material!==batch.material){
        // Keep the single player's surface out of the traffic batch. Reuse
        // its pool on subsequent edits, sharing immutable vertex buffers.
        let own=plates.get(batch)
        if(!own){
          const g=new T.BufferGeometry()
          g.setIndex(batch.geometry.index)
          for(const [name,attr] of Object.entries(batch.geometry.attributes))g.setAttribute(name,attr)
          own=pool(g,material,1,false,batch.receiveShadow)
          plates.set(batch,own)
        }
        own.material=material
        batch=own
      }
    }
    const s=poolState.get(batch)!
    const i=batch.count++
    if(s.wearAttr&&rewear(s.wearAttr,i,wear)){
      if(i<s.wStart)s.wStart=i
      s.wEnd=i+1
    }
    if(s.mEnd){
      writeMatrix(batch.instanceMatrix,i,m)
      s.mEnd=i+1
    }else if(rematrix(batch.instanceMatrix,i,m)){
      s.mStart=i;s.mEnd=i+1
    }
    if(recolor(batch.instanceColor!,i,color)){
      if(i<s.cStart)s.cStart=i
      s.cEnd=i+1
    }
    // Keep one slot free: a bus writes its stripe before it is staged.
    if(batch.count===batch.instanceMatrix.count){
      growPool(batch)
      if(s.wearAttr)s.wearAttr=batch.geometry.getAttribute('carWear') as T.InstancedBufferAttribute
    }
  }
  const alpha=new T.Color()
  const stamp=(pose:T.Matrix4,x:number,y:number,z:number,length:number,width:number,a:number)=>{
    stage(shade,transform.makeScale(length/6.45,1,width/3.46).setPosition(x,y,z).premultiply(pose),alpha.setScalar(a))
  }
  // Red taillight spill on the asphalt behind braking cars, reusing the
  // existing additive beam pool at zero extra draw calls.
  const brakeSpill=(pose:T.Matrix4,tail:number,night:number)=>{
    const wet=damp.value
    if(night<=.03&&wet<=.15)return
    const strength=Math.max(night*.16,wet*.08)*(1+.55*wet)
    stage(beams,transform.makeScale(-.26,1,.56).setPosition(-tail-1.45,.058,0).premultiply(pose),tint.copy(brakeRed).multiplyScalar(strength))
  }
  // Tyre prints and sill lines in the car's own frame (+X forward, +Z
  // right), lying on the plane the wheels rest on. Parked cars use this
  // whole set; their page keeps only the broad blob.
  function tyres(pose:T.Matrix4,model:number,lift:number,core:boolean,floor:WheelSupport){
    const [front,rear,half]=tracks[model]
    for(const side of sides){
      for(let a=0;a<2;a++){
        const axle=a===0?front:-rear
        transform.makeScale(.62/6.45,1,.36/3.46).setPosition(axle,0,side*half).premultiply(pose)
        transform.elements[13]=floor.contact(axle,side)
        stage(shade,transform,alpha.setScalar(1))
      }
      stamp(pose,(front-rear)/2,lift,side*(half+.06),front+rear-.35,.24,.62)
    }
    // Reaches the bumpers: the sun's shadow starts late under a body, and a
    // lit strip there lifted the car off the road.
    if(core)stamp(pose,(front-rear)/2,lift,0,front+rear+2.2,half*2+.5,.8)
  }
  // Wheel roll capped above the blur speed, kept per car so the drawn
  // angle never jumps when a car brakes through the threshold.
  const rolled=new WeakMap<Motorist,[metres:number,angle:number]>()
  function roll(car:Motorist){
    let r=rolled.get(car)
    if(!r)rolled.set(car,r=[car.metres,car.metres])
    const step=car.metres-r[0],v=car.speed
    r[1]+=Math.abs(v)>.01?step*spinSpeed(v)/v:step
    r[0]=car.metres
    return r[1]
  }
  const lamps=trafficLamps(pool,stage)
  const glass=sharedGlass??new T.MeshStandardMaterial({color:0x303f45,side:T.DoubleSide,transparent:true,depthWrite:false,roughness:.29,metalness:.1})
  const drawCabin=cabin(pool,stage,riders)
  const drawBus=yield* busFleetSteps(pool,stage,riders,glass,buses,c=>wireLateral(w,c.x,c.z,c.u,c.v,contactBack),w,drawCabin)
  // Keep the model order used by traffic indices, yielding between cars.
  const fleet:ReturnType<typeof trafficModel>[]=[]
  for(const car of [source,...models]){
    yield
    fleet.push(trafficModel(car,pool,stage,riders.driver))
  }
  yield
  // The player-only 965 and Lanos occupy slots 8 and 9 in the axle and lamp tables.
  fleet[10]=trafficModel(aveo,pool,stage,riders.driver)
  yield
  for(const id of [11,12] as const){
    const body=responseBody(id)
    fitFinish(body)
    fleet[id]=trafficModel(body,pool,stage,riders.driver)
    yield
  }
  fleet[bikeModel]=trafficModel(motorcycleBody(),pool,stage,riders.driver)
  const boot=supportLeg(pool,stage)
  yield
  // A model that arrives on the road. Its far shapes took the main thread 350 ms
  // and its shaders 100 ms: reduce in a worker, and show it once it can be drawn.
  async function late(body:T.Group){
    const fresh=new T.Group()
    const draw=await buildFleet(VehicleWorker,async()=>{
      const from=group.children.length,made=trafficModel(body,pool,stage,riders.driver)
      // Borrowed for compiling only, the pools stay children of the fleet.
      fresh.children=group.children.slice(from)
      return made
    })
    await compile(fresh).catch(error=>console.warn('Late car shaders',error))
    return draw
  }
  // Keep the procedural car for distant traffic and while its GLB is loading.
  // Only request a model once a matching car is visible in this fleet.
  const detailed:Partial<Record<11|12,ReturnType<typeof trafficModel>|null>>={}
  function approach(id:11|12){
    if(detailed[id]!==undefined)return
    detailed[id]=null
    responseDetail(id).then(async body=>{
      fitFinish(body)
      detailed[id]=await late(body)
    }).catch(error=>console.warn('Using standard emergency vehicle',id,error))
  }
  // The bodies of the VIP cars arrive when the player or someone in sight drives
  // one. An Octavia stands in until then.
  const guests:Partial<Record<VipModel,ReturnType<typeof trafficModel>|null>>={}
  function shown(model:number){
    if(!isVipModel(model))return model
    if(guests[model]===undefined){
      guests[model]=null
      vipBody(model).then(async body=>{
        guests[model]=fleet[model]=await late(body)
      }).catch(error=>{
        console.warn('Using an ordinary body for VIP car',model,error)
        setTimeout(()=>delete guests[model],15000)
      })
    }
    return guests[model]?model:6
  }
  const beacon=roofLights(pool,stage)
  const drawTram=tramFleet(tram,pool,stage,drawCabin)
  const bounds=new T.Sphere()
  const tiers=new TierMemory<Motorist>(),parkedTiers=new TierMemory<Parked>(),tramTiers=new TierMemory<Tram>(),peerTiers=new TierMemory<StandInCar>()
  const nearby:[range:number,car:Parked,visible:boolean][]=[],nearbyPool:[range:number,car:Parked,visible:boolean][]=[]
  const drift=new Map<Parked,Loose>()
  const direction=new T.Vector3(),view=new T.Frustum(),projection=new T.Matrix4()
  let camX=0,camZ=0,cosine=0,nearbyCount=0,maxParkedRangeSq=parkedRange*parkedRange
  const visit=(car:Parked)=>{
    const dx=car[0]-camX,dz=car[2]-camZ,distSq=dx*dx+dz*dz
    if(distSq>maxParkedRangeSq)return
    const range=Math.sqrt(distSq)
    if(range>55&&dx*direction.x+dz*direction.z<range*cosine)return
    bounds.center.set(car[0],car[1]+1,car[2]);bounds.radius=3
    const visible=view.intersectsSphere(bounds)
    if(!visible&&range>18)return
    let entry=nearbyPool[nearbyCount]
    if(!entry)nearbyPool[nearbyCount]=entry=[range,car,visible]
    else{entry[0]=range;entry[1]=car;entry[2]=visible}
    nearby[nearbyCount++]=entry
  }
  // A car behind houses keeps its shadow and its marks on the road. Only the
  // body, some thirty draws per model, is left out.
  type ParkedCache={model:number;pose:T.Matrix4;color:T.Color;wear:number;roll:number;curve:number;owner:number;yawJitter:number}
  const parkedCache=new WeakMap<Parked,ParkedCache>()
  type StoppedCarCache={x:number;z:number;u:number;v:number;fast:boolean;pose:T.Matrix4;support:WheelSupport}
  const stoppedCache=new WeakMap<Motorist,StoppedCarCache>()
  const rollMatrix=new T.Matrix4(),groundPose=new T.Matrix4()
  function update(camera:T.PerspectiveCamera,sight?:HiddenDraws,trace?:ReturnType<typeof tyreTracks>['trace'],motion?:VehicleMotion,reduced=false,player?:Player,dt=0,load?:LoadProfile,actorShadows=true){
    drawProxies=actorShadows
    camera.getWorldDirection(direction)
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    camX=camera.position.x;camZ=camera.position.z
    cosine=Math.cos(Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.hypot(camera.aspect,1))+.12)
    for(let i=0;i<poolList.length;i++){
      const s=poolList[i]
      s.mesh.count=0
      s.mStart=s.cStart=s.wStart=Infinity
      s.mEnd=s.cEnd=s.wEnd=0
    }
    const night=nightPower.value,clock=performance.now()/1000
    const rangeScale=Math.min(reduced?.72:1,load?.parkedRange??1)
    const countScale=Math.min(reduced?.55:1,load?.parkedShare??1)
    const activeLodScale=movingLodScale*(load?.vehicleLod??1)
    const maxParkedRange=(parkedRange+(parkedAfterDark-parkedRange)*night)*rangeScale
    const activeParkedLimit=Math.round(parkedLimit*countScale)
    const activeTyreRange=load&&load.relief>=2?Math.min(10,tyreRange*.6):reduced?tyreRange*.6:tyreRange
    const activeGlassRange=load&&load.relief>=2?12:34
    const activePoseRange=load&&load.relief>=2?18:36
    maxParkedRangeSq=maxParkedRange*maxParkedRange
    // Without the sun only sky light grounds a car, so the soft blob is
    // the main cue and is drawn darker; the tyre cores stay constant.
    const blob=contactStrength(night)
    // Stage stationary parked cars before moving traffic so moving cars
    // entering/leaving never shift parked indices or force full-pool uploads.
    nearbyCount=0
    drift.clear()
    eachParked(visit)
    // Pushed-loose cars left their page's shadow behind and carry their own.
    for(const l of released.values()){drift.set(l.pose,l);visit(l.pose)}
    nearby.length=nearbyCount
    if(nearbyCount>activeParkedLimit){nearby.sort(byRange);nearby.length=activeParkedLimit}
    for(let i=0;i<nearby.length;i++){
      const [range,car,visible]=nearby[i]
      const loose=drift.size?drift.get(car):undefined
      let cached=loose?undefined:parkedCache.get(car)
      let model:number,yawJitter:number,carRoll:number,curve:number,owner:number,color:T.Color
      if(cached){
        model=cached.model;yawJitter=cached.yawJitter;carRoll=cached.roll;curve=cached.curve;owner=cached.owner
        pose.copy(cached.pose);color=cached.color;wear=cached.wear
      }else{
        model=parkedModel(car)
        const seed=car[7]??car[5]
        // A degree of yaw, a little roll and a centimetre of squat (tyre
        // pressure, load) so rows do not look stamped. Collision blocks
        // come from the page and stay put.
        const h=hash(car[5],seed)
        yawJitter=(hash(seed,3)-.5)*.035
        parkedPose(pose,car).multiply(parkedShift.makeRotationFromEuler(jitter.set((h-.5)*.012,yawJitter,0)).setPosition(0,-.012*hash(seed,5),0))
        wear=carWear(model,car[5],seed)
        carRoll=h*2;curve=parkedCurvature(hash(seed,17));owner=hash(seed,car[5]+37)
        if(!loose){
          const col=weathered(new T.Color(),paintOf(model,car[5]),wear)
          cached={model,pose:pose.clone(),color:col,wear,roll:carRoll,curve,owner,yawJitter}
          parkedCache.set(car,cached)
          color=col
        }else{
          color=weathered(tint,paintOf(model,car[5]),wear)
        }
      }
      if(!visible){
        wear=0
        fleet[model](pose,white,0,0,0,0,0,0,true)
        continue
      }
      // Rows stand still and far apart from the eye: past 20 m they step down
      // sooner, which pays for the cars of vergeCars.ts.
      const parkedLod=(device.mobile?Math.max(range*1.8,range*2.5-10):Math.max(range*1.5,range*2.1-10))*(load?.vehicleLod??1)
      const tier=mobileTier(parkedTiers.pick(car,screenRange(parkedLod,camera.fov,reduced)))
      if(loose){
        const {x,z,yaw,vx,vz,spin,rollHit:hit}=loose,u=Math.cos(yaw),v=-Math.sin(yaw)
        if(range<activeTyreRange&&(vx||vz||spin))trace?.(loose,x,car[1],z,u,v,model,vz*u-vx*v,spin,Math.abs(vx*u+vz*v)*.46,hit)
        if(hit){
          groundPose.copy(pose)
          pose.multiply(rollMatrix.makeRotationX(-hit.angle));pose.elements[13]+=hit.lift
        }
      }
      fleet[model](pose,color,carRoll,tier,curve,0,0,0,sight?.covers(car,camera,car[0],pose.elements[13]-.2,car[2],2.6,2),owner)
      wear=0
      if(loose?.rollHit)pose.copy(groundPose)
      if(range<activeTyreRange&&!loose?.rollHit?.air)tyres(pose,model,.004,true,resting(car,model,car[3]+yawJitter))
      if(loose)stamp(pose,0,.03,0,5.5,2.9,blob)
    }
    // Other players' cars beyond the few drawn in full. Their lamps and tyre
    // marks come from peerCars.ts.
    for(const car of standIns.cars){
      const e=car.pose.elements,x=e[12],z=e[14],range=Math.hypot(x-camX,z-camZ)
      bounds.center.set(x,e[13]+1,z);bounds.radius=3
      const visible=view.intersectsSphere(bounds)
      if(!visible&&range>18)continue
      const lod=Math.max(range*1.8,range*2.5-10),tier=mobileTier(peerTiers.pick(car,screenRange(lod,camera.fov,reduced)))
      wear=2
      fleet[shown(car.model)](car.pose,car.color,car.metres,tier,0,0,0,0,!visible||sight?.covers(car,camera,x,e[13]-.2,z,2.6,2),.5)
      wear=0
    }
    const body=player?.borrowed,at=player?.drive?player:player?.waiting
    if(player&&body&&at){
      const {paint,seed}=body,model=shown(body.model),{x,y,z,yaw}=at,driving=player.drive
      const speed=driving?player.speed:0,hit=driving?player.rollHit:undefined
      support.fit(road,x,y,z,Math.sin(yaw),-Math.cos(yaw),model,.012)
      const ride=player.roadContact.suspension
      const bank=support.bank+(driving?ride.roll+player.lean:0)+(hit?.angle??0)
      const pitch=support.pitch+(driving?ride.pitch+player.dive:0)
      pose.makeRotationFromEuler(bodyAngles.set(-bank,Math.PI/2-yaw,pitch,'YZX'))
        .setPosition(x,support.height+(driving?ride.height-player.compression:0)+(hit?.lift??0),z)
      // Street cars bypass the garage mesh. Reproject their sprung pose too,
      // or the chase camera smears the body as if it were stationary scenery.
      if(driving&&motion)trackBody(motion,body,model,0)
      body.metres+=spinSpeed(speed)*dt
      // A colour the player chose is fresh paint.
      const chosen=hexOf(coatOf(player)),age=chosen===undefined?carWear(body.model,paint,seed):.1
      wear=age+(driving?2:0)
      // Keep the same ambulance when the driver takes over or steps out.
      if(model===12)approach(model)
      const close=model===12?detailed[model]:null
      const draw=close??fleet[model]
      tuning=body.selected?tuningOf(carIndex(player)):0
      custom=!!body.selected&&!!(plateDigits()||district())
      draw(pose,chosen===undefined?weathered(tint,paintOf(body.model,paint),wear):ownPaint.setHex(chosen),body.metres,0,
        driving?Math.tan(player.steer)/player.wheelbase:0,0,support.twist,blurAmount(speed),false,
        body.parked?hash(seed,paint+37):hash(paint,seed+37))
      custom=false;tuning=0
      wear=0
      if(model===12&&driving&&!hit)beacon(pose,model,clock,seed,Boolean(close))
      stamp(pose,0,.03,0,5.5,2.9,blob)
      if(!hit?.air)tyres(pose,model,.012,true,support)
      if(driving){
        lamps(pose,model,night,player.braking,0,false,false,reversing(speed))
        if(player.braking&&!hit?.air)brakeSpill(pose,-lampFits[model].tail[0][0],night)
      }
    }
    const cars=traffic.cars,worn=traffic.worn?1:0,totalCars=cars.length+worn+standIns.buses.length
    for(let ci=0;ci<totalCars;ci++){
      const car=ci<cars.length?cars[ci]:ci<cars.length+worn?traffic.worn!:standIns.buses[ci-cars.length-worn]
      const {x,z}=car
      const dx=x-camX,dz=z-camZ,range=Math.hypot(dx,dz)
      // Cull distant traffic while retaining nearby off-camera shadows.
      if(range>55&&dx*direction.x+dz*direction.z<range*cosine)continue
      // Identity follows the seeded car, independent of distance and rank.
      const response=responseModel(car),model=car.bike?bikeModel:response||movingModel(car.shape),service=car.service
      const radius=longBody(service)?6.5:service?5:model===12?3.5:3
      // Coarse frustum cull before 5-sample ground wheel fitting so off-screen
      // traffic skips world.ground entirely; +2.5 m margin covers raised decks.
      if(range>18){
        bounds.center.set(x,(car.y??w.height(x,z))+1,z);bounds.radius=radius+2.5
        if(!view.intersectsSphere(bounds))continue
      }
      const fastPose=!service&&!car.bike&&!car.knock&&range>activePoseRange
      if(service)vehiclePose(pose,w,car)
      else{
        const held=Math.abs(car.speed)<1e-4&&!car.knock?stoppedCache.get(car):undefined
        if(held&&held.x===x&&held.z===z&&held.u===car.u&&held.v===car.v&&(held.fast===fastPose||!held.fast)){
          pose.copy(held.pose)
          support.copy(held.support)
        }else{
          if(fastPose)trafficCarPoseFast(pose,w,car,support)
          else trafficCarPose(pose,w,car,model,road,support)
          if(Math.abs(car.speed)<1e-4&&!car.knock){
            if(held){held.x=x;held.z=z;held.u=car.u;held.v=car.v;held.fast=fastPose;held.pose.copy(pose);held.support.copy(support)}
            else{const sp=new WheelSupport();sp.copy(support);stoppedCache.set(car,{x,z,u:car.u,v:car.v,fast:fastPose,pose:pose.clone(),support:sp})}
          }
        }
      }
      if(!service&&!car.bike&&range<activeGlassRange)glassCar(range,x,pose.elements[13],z,car.u,car.v,paintOf(model,car.paint),!!car.braking,car.speed)
      bounds.center.set(x,pose.elements[13]+1,z);bounds.radius=radius
      const visible=view.intersectsSphere(bounds)
      if(!visible&&range>18)continue
      // Off-screen cars keep their tier, so only on-screen ranges switch it.
      const tier=visible?mobileTier(tiers.pick(car,screenRange(range*activeLodScale,camera.fov,reduced))):farthest
      if(service){
        wear=.3+hash(car.seed,7)*.5
        if(visible)motion?.track(car,pose,range,longBody(service)?6.1:4.4,3.25,1.27)
        drawBus(car,pose,range,night,view,tier,service,!visible)
        wear=0
        const {coach,trolleybus}=service
        if(trolleybus){
          if(visible){
            stage(shade,transform.makeScale(2.55,1,1.26).setPosition(0,.039,0).premultiply(pose),alpha.setScalar(blob))
            if(range<busAxleRange)for(const side of sides)for(const axle of trolleyAxles)
              stage(shade,transform.makeScale(.21,1,.24).setPosition(axle,.043,side*1.0).premultiply(pose),white)
          }
          if(night>.03)for(const side of sides)stage(beams,transform.makeTranslation(trolleyLength/2+5.05,.058,side*.93).premultiply(pose),tint.copy(warm).multiplyScalar(night*.1))
          continue
        }
        if(visible){
          stage(shade,transform.makeScale(coach?1.57:1.34,1,coach?1.21:1.11).setPosition(0,.039,0).premultiply(pose),alpha.setScalar(blob))
          // The chassis contact alone fades before the outside tires. Share
          // the shadow batch instead of adding four draws per nearby bus.
          if(range<busAxleRange)for(const side of sides)for(const axle of coach?coachAxles:shuttleAxles){
            stage(shade,transform.makeScale(.19,1,.22).setPosition(axle,.043,side*(coach?.98:.88)).premultiply(pose),white)
          }
        }
        if(night>.03)for(const side of sides)stage(beams,transform.makeTranslation(coach?8.7:8.05,.058,side*(coach?.705:.76)).premultiply(pose),tint.copy(warm).multiplyScalar(night*.1))
        continue
      }
      if(car.bike){
        // A single track stays on the ground while the frame leans in a
        // bend. Project the headlight and both tyre shadows before banking.
        if(night>.03)stage(beams,transform.makeTranslation(6.18,.052,0).premultiply(pose),tint.copy(warm).multiplyScalar(night*.1))
        const covered=!visible||sight?.covers(car,camera,x,pose.elements[13]-.2,z,1.25,2.1)
        if(!covered){
          stamp(pose,0,.012,0,2.24,.92,blob)
          if(range<activeTyreRange)for(const sign of sides){
            const axle=sign*tracks[bikeModel][0]
            transform.makeScale(.46/6.45,1,.27/3.46).setPosition(axle,0,0).premultiply(pose)
            transform.elements[13]=support.contact(axle,1)
            stage(shade,transform,white)
          }
        }
        pose.multiply(rollMatrix.makeRotationX(bikeLean(car.speed,car.curvature)))
        motion?.track(car,pose,range,1.12,1.74,.57)
        fleet[model](pose,white,roll(car),tier,T.MathUtils.clamp(car.curvature??0,-.31,.31),0,0,0,covered)
        if(!covered){
          boot(pose,car.speed)
          const turn=indicator(car,pose)
          lamps(pose,model,night,car.braking,turn,turn!==0&&flashing(car,clock),winking(car,clock),false,range)
        }
        continue
      }
      if(!visible){
        fleet[model](pose,white,0,0,0,0,0,0,true)
        if(night>.03){
          const {head}=lampFits[model],nose=head[0]
          for(const sign of sides)stage(beams,transform.makeTranslation(nose+5.45,.058,sign*(head[2]+.2)).premultiply(pose),tint.copy(warm).multiplyScalar(night*.1))
        }
        continue
      }
      // A whole 2 on top tells the glass that somebody drives (carFinish.ts).
      wear=carWear(model,car.paint,car.shape)+(car===traffic.worn?0:2)
      const k=car.knock
      if(k){
        if(range<activeTyreRange)trace?.(k,x,support.height,z,car.u,car.v,model,k.vz*car.u-k.vx*car.v,k.spin,Math.abs(k.vx*car.u+k.vz*car.v)*.34,k.rollHit,support)
        if(k.rollHit){
          groundPose.copy(pose)
          pose.multiply(rollMatrix.makeRotationX(-k.rollHit.angle));pose.elements[13]+=k.rollHit.lift
        }
      }
      const highRoof=model===12
      if(motion)trackBody(motion,car,model,range)
      const blur=!device.mobile&&range<45?blurAmount(car.speed):0
      const covered=sight?.covers(car,camera,x,pose.elements[13]-.2,z,highRoof?2.8:2.6,highRoof?2.85:2)
      if(response&&!car.bike&&!covered&&tier<=2)approach(response)
      const close=response&&!car.bike&&tier<=1?detailed[response]:null
      const draw=close??fleet[model]
      draw(pose,weathered(tint,paintOf(model,car.paint),wear),roll(car),tier,car.curvature,car.sweep,support.twist,blur,covered,hash(car.paint,car.shape+37))
      wear=0
      if(response&&!covered&&!k?.rollHit&&range<105)beacon(pose,response,clock,car.seed,Boolean(close))
      if(k?.rollHit)pose.copy(groundPose)
      const {head}=lampFits[model],nose=head[0],tail=-lampFits[model].tail[0][0]
      transform.makeScale((nose+tail)/4.2,1,tracks[model][2]/.72).premultiply(pose)
      transform.setPosition(x,(fastPose?support.height-.012:road(x,z,support.height))+markLift,z)
      stage(shade,transform,alpha.setScalar(blob))
      if(k?.rollHit?.air)continue
      if(range<activeTyreRange)tyres(pose,model,.012,true,support)
      // The footprint starts just ahead of the bumper, centred a little
      // outside each lamp as dipped beams spread toward the kerb.
      if(night>.03)for(const sign of sides)stage(beams,transform.makeTranslation(nose+5.45,.058,sign*(head[2]+.2)).premultiply(pose),tint.copy(warm).multiplyScalar(night*.1))
      if(car.braking&&!covered&&range<65)brakeSpill(pose,tail,night)
      const turn=indicator(car,pose)
      lamps(pose,model,night,car.braking,turn,turn!==0&&flashing(car,clock),winking(car,clock),false,range)
    }
    // Trams stand out much farther than cars: a 15 m body over the street.
    for(const t of trams.trams){
      const dx=t.x-camX,dz=t.z-camZ,range=Math.hypot(dx,dz)
      if(range>70&&dx*direction.x+dz*direction.z<range*cosine)continue
      bounds.center.set(t.x,(t.yFront+t.yRear)/2+2,t.z);bounds.radius=8.5
      if(range>25&&!view.intersectsSphere(bounds))continue
      const tier=mobileTier(tramTiers.pick(t,screenRange(range/1.8,camera.fov,reduced)))
      tramPose(pose,t,t.yFront,t.yRear)
      wear=.25+hash(t.seed,11)*.45
      motion?.track(t,pose,range,7.6,3.6,1.3)
      drawTram(t,pose,t.yFront,t.yRear,view,tier,night)
      wear=0
      stage(shade,transform.makeScale(16.2/6.45,1,2.9/3.46).setPosition(0,.03,0).premultiply(pose),alpha.setScalar(blob))
      if(night>.03)for(const side of sides)stage(beams,transform.makeTranslation(14.2,.05,side*.75).premultiply(pose),tint.copy(warm).multiplyScalar(night*.1))
    }
    // A borrowed car or a mission vehicle can be the only draw on an empty street.
    let visible=false
    for(let i=0;i<poolList.length;i++){
      const s=poolList[i],m=s.mesh
      // Far tiers simplify some small parts down to nothing.
      m.visible=m.count>0&&m.geometry.index?.count!==0
      if(m.count){
        visible||=m.visible
        if(s.mEnd)uploadSlice(m.instanceMatrix,s.mStart*16,s.mEnd*16)
        if(s.cEnd)uploadSlice(m.instanceColor!,s.cStart*3,s.cEnd*3)
        if(s.wEnd)uploadSlice(s.wearAttr!,s.wStart,s.wEnd)
      }
    }
    group.visible=visible
  }
  return {group,update,glass,nearby}
}
