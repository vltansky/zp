import * as T from 'three'
import {castsProxyShadows} from './shadowProxy.ts'

// This scene owns exactly one sun. Use its two nested shadow cameras only in
// the two-shadow variant, preserving custom façade and road shader hooks.
const anchor='getDirectionalLightInfo( directionalLight, directLight );'
const blend=`
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2
    // Three sorts shadow lights stably. The close sun enters the scene first.
    #if UNROLLED_LOOP_INDEX == 0
      directLight.color *= 1.0 - smoothstep( 62.0, 80.0, length( geometryPosition ) );
    #else
      directLight.color *= smoothstep( 62.0, 80.0, length( geometryPosition ) );
    #endif
  #endif`

// The close sun. The dynamic fallback and handheld limits keep 1024.
export function sunShadow(quality:number,reduced:boolean,limit:number){
  return reduced||limit<2048?1024:quality===2&&limit>=4096?4096:2048
}
// A distant cascade is cached while the camera stays in the same 24 m
// cell. The low tier and the dynamic performance fallback keep one map.
// Phones keep a 1024 far map (4 MB) on medium and high: their near map ends
// 49 m away, and without this one the streets beyond it have no shadows.
export function districtShadow(quality:number,reduced:boolean,limit:number,handheld=false){
  if(quality===0||reduced)return 0
  return handheld?1024:limit<4096?0:quality===2?2048:1024
}
export function squareContrast(haze:number){
  const t=Math.max(0,Math.min(1,(1-haze)/.48))
  return t*t*(3-2*t)
}

// The far map spans 384 m, so a texel is 19 cm at 2048 and 37.5 cm at 1024.
// Its shadow camera draws only this layer and the vehicle proxies. Casters
// whose bounding diameter is under one texel would leave at most a blurred
// texel beyond the 62-80 m blend, yet cost a draw call on every refresh.
const farLayer=2
// Pages and actors never rescale, so the diameter is measured once per mesh.
const diameters=new WeakMap<T.Mesh,number>()
const instance=new T.Matrix4()
function casterDiameter(mesh:T.Mesh){
  let d=diameters.get(mesh)
  if(d!==undefined)return d
  const g=mesh.geometry
  if(!g.boundingSphere)g.computeBoundingSphere()
  let scale=mesh.matrixWorld.getMaxScaleOnAxis()
  if(mesh instanceof T.InstancedMesh){
    let s=0
    for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,instance);s=Math.max(s,instance.getMaxScaleOnAxis())}
    scale*=s
  }
  d=2*(g.boundingSphere?.radius??Infinity)*scale
  // An actor pool can be empty or hold only zero-scale parked instances at
  // its first refresh; caching that 0 would keep it out of the far map for good.
  if(d>0)diameters.set(mesh,d)
  return d
}
function markFarCasters(scene:T.Object3D,texel:number){
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh)||!o.castShadow)return
    if(casterDiameter(o)>=texel)o.layers.enable(farLayer)
    else o.layers.disable(farLayer)
  })
}

export function sunCascade(scene:T.Scene){
  const chunk=T.ShaderChunk.lights_fragment_begin
  const supported=chunk.includes(anchor)
  if(supported&&!chunk.includes(blend))T.ShaderChunk.lights_fragment_begin=chunk.replace(anchor,anchor+blend)
  const far=new T.DirectionalLight()
  far.visible=false
  scene.add(far,far.target)
  const shadow=far.shadow
  shadow.autoUpdate=false
  shadow.mapSize.set(2048,2048)
  shadow.normalBias=.125
  shadow.bias=-.00032
  shadow.radius=1.5
  shadow.camera.layers.set(farLayer)
  castsProxyShadows(far)
  Object.assign(shadow.camera,{left:-192,right:192,bottom:-192,top:192,near:5,far:480})
  shadow.camera.updateProjectionMatrix()
  let revision=-1
  return {
    set(sun:T.DirectionalLight,resolution:number){
      far.visible=far.castShadow=resolution>0&&supported
      // Changing quality invalidates the physical target. Resizing only
      // mapSize would leave the old allocation alive until the next jump.
      if(far.visible&&shadow.mapSize.x!==resolution){
        shadow.map?.dispose()
        shadow.map=null
        shadow.mapSize.set(resolution,resolution)
        shadow.normalBias=resolution===1024?.194:.125
        shadow.bias=resolution===1024?-.00044:-.00032
        shadow.radius=resolution===1024?1.08:1.5
      }
      far.color.copy(sun.color)
      far.intensity=sun.intensity
      shadow.needsUpdate=far.visible&&(far.intensity>0||!shadow.map)
      if(!far.visible&&shadow.map){
        shadow.map.dispose()
        shadow.map=null
      }
    },
    frame(p:T.Vector3,dir:T.Vector3,streamRevision:number,settled:boolean){
      if(!far.visible)return
      const target=far.target.position
      const x=Math.round(p.x/24)*24,y=Math.round(p.y/12)*12,z=Math.round(p.z/24)*24
      // Cache the distant streets through actor animation. Refresh once the
      // incoming pages settle, instead of redrawing them on every upload.
      if(far.intensity&&(target.x!==x||target.y!==y||target.z!==z||settled&&revision!==streamRevision)){
        shadow.needsUpdate=true
        revision=streamRevision
      }
      target.set(x,y,z)
      far.position.copy(target).addScaledVector(dir,240)
      // Pages streamed since the last refresh join or leave the layer here.
      if(shadow.needsUpdate)markFarCasters(scene,384/shadow.mapSize.x)
    }
  }
}
