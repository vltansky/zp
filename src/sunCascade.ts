import * as T from 'three'
import {device} from './deviceProfile.ts'
import {castsProxyShadows,shadowLayer} from './shadowProxy.ts'

// This scene owns exactly one sun. Use its two nested shadow cameras only in
// the two-shadow variant, preserving custom façade and road shader hooks.
const anchor='getDirectionalLightInfo( directionalLight, directLight );'
const pointAnchor='getPointLightInfo( pointLight, geometryPosition, directLight );'
const spotAnchor='getSpotLightInfo( spotLight, geometryPosition, directLight );'
const directCall='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );'
const blend=`
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2
    // Three sorts shadow lights stably. The close sun enters the scene first.
    {
      // The close map ends 49 m from the player on medium and on phones, and
      // 88 m on high. Hand over at its own edge: past it every receiver is lit.
      vec2 closeEdge = abs( vDirectionalShadowCoord[ 0 ].xy - 0.5 );
      float cascadeW = ( 1.0 - smoothstep( 62.0, 80.0, length( geometryPosition ) ) )
        * ( 1.0 - smoothstep( 0.41, 0.48, max( closeEdge.x, closeEdge.y ) ) );
      #if UNROLLED_LOOP_INDEX == 1
        cascadeW = 1.0 - cascadeW;
      #endif
      directLight.color *= cascadeW;
      directLight.visible = directLight.visible && cascadeW > 0.0;
    }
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
// Keep a small overlap between adjacent cells. Steering across a boundary
// should not restart six slices. Exact captures and map views stay grid-aligned.
export function follow(value:number,centre:number,grid:number,hold:boolean){
  return hold&&Math.abs(value-centre)<=grid*.625?centre:Math.round(value/grid)*grid
}
// One redraw is several hundred draw calls. While driving, ShadowCache draws
// it in this many shares, one per frame. Each share has a layer of its own.
const farSlices=6
const sliceLayer=4
const sliceMasks=Array.from({length:farSlices},(_,i)=>1<<sliceLayer+i)
const allSlices=sliceMasks.reduce((a,b)=>a|b)
// Vehicles move, so their hulls go last.
const slices=sliceMasks.map((mask,i)=>i===farSlices-1?mask|1<<shadowLayer:mask)
export type FarShadow={
  light:T.DirectionalLight
  // The next redraw follows a short step along the street and may take a few
  // frames. Anything else, such as a new hour or a jump, needs it at once.
  gradual:boolean
  // Shares are still being drawn: the light must stay where it is.
  building:boolean
  // Tracks the latest streamRevision so ShadowCache only rescans sway meshes
  // when scene geometry actually changes.
  streamRevision:number
  // 16-bit depth halves far shadow VRAM and bandwidth without near-field bias loss.
  readonly depthType:T.TextureDataType
  readonly slices:readonly number[]
}
function triangles(mesh:T.Mesh){
  const g=mesh.geometry,n=(g.index??g.attributes.position)?.count??0
  return Math.min(n,g.drawRange.count)/3*(mesh instanceof T.InstancedMesh?mesh.count:1)
}
// A draw call costs about as much as this many triangles.
const callWeight=1500
function markFarCasters(scene:T.Object3D,texel:number){
  const load=sliceMasks.map(()=>0)
  let hasEmpty=false
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh)||!o.castShadow)return
    o.layers.mask&=~allSlices
    const d=casterDiameter(o)
    if(d===0)hasEmpty=true
    if(d<texel){o.layers.disable(farLayer);return}
    o.layers.enable(farLayer)
    if(o.layers.isEnabled(shadowLayer))return
    const next=load.indexOf(Math.min(...load))
    load[next]+=callWeight+triangles(o)
    o.layers.mask|=sliceMasks[next]
  })
  return hasEmpty
}

// The overhead map looks at whole neighbourhoods. While reach is set, the
// distant map covers that many metres around the focus instead of 192, and
// refreshes at most once per interval while blocks stream in.
export const mapShadow={reach:0}
const refreshInterval=350
// Steps, so that a slow zoom redraws the shadows a few times and not every frame.
export function mapReach(height:number){
  return height<90?0:height<170?260:height<300?420:height<520?680:1050
}

// Three turns five shadow taps by per-pixel noise. A temporal pass would melt
// that; without one every soft edge is a screen of dots. Four fixed taps with
// the weights of a tent four texels wide are smooth at any angle, and one fewer.
const noisyTaps=/float phi = interleavedGradientNoise\( gl_FragCoord\.xy \) \* PI2;\s*shadow = \([\s\S]*?\) \* 0\.2;/
const smoothTaps=`vec2 at = shadowCoord.xy * shadowMapSize + 0.5;
        vec2 cell = floor( at ), part = at - cell;
        vec2 low = 3.0 - 2.0 * part, high = 1.0 + 2.0 * part;
        vec4 tap = vec4( ( 2.0 - part ) / low - 1.5, part / high + 0.5 );
        tap = ( tap + cell.xyxy ) * texelSize.xyxy;
        shadow = (
          low.y * ( low.x * texture( shadowMap, vec3( tap.xy, shadowCoord.z ) ) + high.x * texture( shadowMap, vec3( tap.zy, shadowCoord.z ) ) ) +
          high.y * ( low.x * texture( shadowMap, vec3( tap.xw, shadowCoord.z ) ) + high.x * texture( shadowMap, vec3( tap.zw, shadowCoord.z ) ) )
        ) * 0.0625;`
// On mobile GPUs (iOS/Mali/Adreno), 2 opposing rotated hardware-PCF taps keep
// smooth bilinear shadow edges with zero noise while halving shadow texture fetches.
const mobileTaps=`vec2 o = vec2( 0.749, 0.36 ) * texelSize;
        shadow = (
          texture( shadowMap, vec3( shadowCoord.xy + o, shadowCoord.z ) ) +
          texture( shadowMap, vec3( shadowCoord.xy - o, shadowCoord.z ) )
        ) * 0.5;`
export const shadowTaps=(mobile:boolean)=>mobile?mobileTaps:smoothTaps
function smoothShadows(mobile:boolean){
  const chunk=T.ShaderChunk.shadowmap_pars_fragment
  T.ShaderChunk.shadowmap_pars_fragment=chunk.replace(noisyTaps,shadowTaps(mobile))
}

export function sunCascade(scene:T.Scene,mobile=device.mobile){
  smoothShadows(mobile)
  const chunk=T.ShaderChunk.lights_fragment_begin
  const supported=chunk.includes(anchor)
  if(supported&&!chunk.includes(blend)){
    T.ShaderChunk.lights_fragment_begin=chunk
      .replace(anchor,anchor+blend)
      .replace(pointAnchor,`if ( pointLight.color != vec3( 0.0 ) ) { ${pointAnchor} } else { directLight.visible = false; }`)
      .replace(spotAnchor,`if ( spotLight.color != vec3( 0.0 ) ) { ${spotAnchor} } else { directLight.visible = false; }`)
      .replaceAll(directCall,`if ( directLight.visible ) ${directCall}`)
  }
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
  const state:FarShadow={light:far,gradual:false,building:false,streamRevision:-1,depthType:T.UnsignedShortType,slices}
  let revision=-1,reach=192,refreshed=0,asked=2048,markedRevision=-1,markedTexel=-1
  // Bias grows with the texel, or wide maps would stripe every flat roof.
  const fit=()=>{
    const texel=2*reach/shadow.mapSize.x
    shadow.normalBias=reach>192?.68*texel:texel>.2?.194:.125
    shadow.bias=texel>.2&&reach===192?-.00044:-.00032
    shadow.radius=texel>.2&&reach===192?1.08:1.5
    Object.assign(shadow.camera,{left:-reach,right:reach,bottom:-reach,top:reach,far:reach*2.5})
    shadow.camera.updateProjectionMatrix()
  }
  // Changing the size invalidates the physical target. Resizing only
  // mapSize would leave the old allocation alive until the next jump.
  const resize=(resolution:number)=>{
    if(shadow.mapSize.x===resolution)return
    shadow.map?.dispose()
    shadow.map=null
    shadow.mapSize.set(resolution,resolution)
    fit()
  }
  // Overhead, this map lights the whole picture and the close one is idle.
  const sized=()=>mapShadow.reach>0?asked*2:asked
  return {
    shadow:state,
    set(sun:T.DirectionalLight,resolution:number,keepCached=false){
      const nextVisible=resolution>0&&supported
      const same=keepCached&&far.visible===nextVisible&&(!nextVisible||asked===resolution&&!!shadow.map)
      far.visible=far.castShadow=nextVisible
      if(far.visible){asked=resolution;resize(sized())}
      far.color.copy(sun.color)
      far.intensity=sun.intensity
      if(same)return
      markedRevision=-1
      state.gradual=state.building=false
      shadow.needsUpdate=far.visible&&(far.intensity>0||!shadow.map)
      if(!far.visible&&shadow.map){
        shadow.map.dispose()
        shadow.map=null
      }
    },
    frame(p:T.Vector3,dir:T.Vector3,streamRevision:number,settled:boolean,whole=true,reduced=false){
      state.streamRevision=streamRevision
      if(!far.visible)return
      const target=far.target.position
      const wide=mapShadow.reach>0
      if(reach!==(mapShadow.reach||192)){
        reach=mapShadow.reach||192
        resize(sized())
        fit()
        state.gradual=state.building=false
        shadow.needsUpdate=true
      }
      // At 48 m spacing even the held phone view stays within 30 m per axis,
      // leaving the 130 m near pages inside the 192 m far projection. In
      // mobile reduced mode widen to 96 m (32 m rise), 60 m per axis: fewer redraws, still covered.
      const mobileReduced=mobile&&reduced
      const grid=wide?reach/6:mobileReduced?96:mobile||reduced?48:24
      const rise=wide?24:mobileReduced?32:mobile||reduced?24:12
      const hold=!whole&&!wide&&!shadow.needsUpdate&&revision===streamRevision
      const x=follow(p.x,target.x,grid,hold),y=follow(p.y,target.y,rise,hold),z=follow(p.z,target.z,grid,hold)
      const now=performance.now()
      if(wide){settled=now-refreshed>refreshInterval}
      // Cache the distant streets through actor animation. Refresh once the
      // incoming pages settle, instead of redrawing them on every upload.
      const step=Math.max(Math.abs(target.x-x)/grid,Math.abs(target.y-y)/rise,Math.abs(target.z-z)/grid)
      // Finish the map being drawn before following the next step. A jump
      // leaves it behind.
      if(state.building&&step<=1)return
      const moved=target.x!==x||target.y!==y||target.z!==z
      if(far.intensity&&(moved||settled&&revision!==streamRevision)){
        // A redraw already due at once stays so.
        state.gradual=!whole&&!wide&&step<=1&&(state.gradual||!shadow.needsUpdate)
        state.building=false
        shadow.needsUpdate=true
        revision=streamRevision
        refreshed=now
      }
      target.set(x,y,z)
      far.position.copy(target).addScaledVector(dir,reach*1.25)
      // Pages streamed since the last refresh join or leave the layer here.
      // Skip full scene traversal when geometry and texel size are unchanged.
      if(shadow.needsUpdate){
        const texel=2*reach/shadow.mapSize.x
        if(!shadow.map||streamRevision!==markedRevision||texel!==markedTexel){
          const hasEmpty=markFarCasters(scene,texel)
          markedRevision=hasEmpty?-1:streamRevision
          markedTexel=texel
        }
      }
    }
  }
}
