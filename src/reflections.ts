import {skyGlow} from './newYear/skyGlow.ts'
import {porchShader} from './porchShader.ts'
import {bounceShader} from './bounceLight.ts'
import {glow} from './lampGlow.ts'
import {recessedGlass,recessedLights,recessedSun} from './windowRecess.ts'
import {roomProjection} from './roomLight.ts'
import {shopAtlas} from './shopAtlas.ts'
import {shopProjection} from './shopGlass.ts'
import {trafficGlass} from './trafficGlass.ts'
import {roomSeconds} from './streetSpill.ts'
import {shopHour} from './shopHours.ts'
import * as T from 'three'
import {leftOut} from './programReady.ts'
import type {World} from './geography.ts'
import type {Atmosphere} from './light.ts'
import {device} from './deviceProfile.ts'
import {CourtyardProbe} from './courtyardProbe.ts'
import {StreetProbe} from './streetProbe.ts'
import {boxProjection,measureBox,probeBox} from './boxProjection.ts'
import {projection,windowLight} from './windowLight.ts'
import {withFrustumCull} from './sceneCull.ts'
import {probePass} from './probePass.ts'
import {setMaterialVisible,syncMaterialVariants} from './materialVariant.ts'

const depthAttachment=[0x8d00] // gl.DEPTH_ATTACHMENT
function discardDepth(renderer:T.WebGLRenderer){
  const gl=renderer.getContext() as WebGL2RenderingContext|undefined
  if(!gl||typeof gl.invalidateFramebuffer!=='function')return
  try{gl.invalidateFramebuffer(gl.FRAMEBUFFER,depthAttachment)}catch{}
}

// The three fixed cameras preserve the individual wings of No. 6. The rest
// of the city shares one roaming capture with two renderer-owned buffers.
export function windowProbes(renderer:T.WebGLRenderer,scene:T.Scene,world:World,material:T.MeshStandardMaterial,rooms:T.Texture,actors:T.Object3D[],vehicleGlass:T.MeshStandardMaterial,displays=shopAtlas()){
  // Preserve unclipped lamp and sky radiance in local reflections. Packed
  // R11F_G11F_B10F (4 B/px) halves probe VRAM and TBDR tile bandwidth vs RGBA16F
  // since every consumer only samples .rgb.
  const packedFloat=renderer.extensions.has('EXT_color_buffer_float')
  const format=packedFloat?T.RGBFormat:T.RGBAFormat
  const type=packedFloat?T.UnsignedInt101111Type:T.UnsignedByteType
  // Phones skip dynamic cubemap probe renders to avoid tile-GPU flushes and
  // save ~7 MB of VRAM; glass cleanly uses the sky environment instead.
  const probesEnabled=!device.mobile
  const cube=(size:number)=>new T.WebGLCubeRenderTarget(probesEnabled?size:1,{format,type,generateMipmaps:probesEnabled,minFilter:probesEnabled?T.LinearMipmapLinearFilter:T.LinearFilter})
  const probes=[[18,-133],[-10,-141],[14,-167]].map(([x,z])=>
    new CourtyardProbe(cube(256),renderer.coordinateSystem,new T.Vector3(x,world.height(x,z)+4.15,z)))
  let courtyardBusy=false
  const ready={value:0},streetReady={value:0}
  const roaming=new StreetProbe()
  let active=cube(128),staging=cube(128)
  const streetSky={value:active.texture},streetCenter={value:new T.Vector3()}
  const lastSky={value:staging.texture},lastCenter={value:new T.Vector3()},streetMix={value:1}
  // Facade boxes travel with their captures through the crossfade.
  const streetBox=probeBox(),lastBox=probeBox(),nextBox=new T.Matrix3()
  const camera=new T.CubeCamera(1.35,105,staging)
  camera.coordinateSystem=renderer.coordinateSystem
  camera.updateCoordinateSystem()
  // One atlas survives material recompilation and page evictions.
  const shopRooms={value:displays}
  material.customProgramCacheKey=()=>'window-glass'
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,skyGlow,trafficGlass,{
      laneSky:{value:probes[0].texture},yardSky:{value:probes[1].texture},frontSky:{value:probes[2].texture},ready,
      streetSky,streetCenter,streetReady,lastSky,lastCenter,streetMix,shopRooms,shopHour,roomSeconds,roomStrip:{value:rooms}
    })
    s.vertexShader='attribute vec3 aperture;varying vec4 roomCode;varying vec3 sitePos;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfloat inset=step(144.,aperture.y)*step(1.,aperture.x);float hall=step(.5,aperture.x)*step(aperture.x,1.5);roomCode=vec4(aperture.x*(1.-hall),aperture.y-144.*inset,aperture.z,inset-hall);sitePos=(modelMatrix * vec4(position,1.)).xyz;')
    s.fragmentShader=`
      varying vec3 sitePos;
      uniform samplerCube laneSky, yardSky, frontSky, streetSky, lastSky;
      uniform vec3 streetCenter, lastCenter;
      uniform float ready, streetReady, streetMix;
      ${projection}
      ${shopProjection}
      ${roomProjection}
    `+s.fragmentShader.replace('#include <map_fragment>',recessedGlass)
      .replace('#include <emissivemap_fragment>',recessedLights)
      .replace('#include <lights_fragment_end>',recessedSun)
      .replace('#include <opaque_fragment>',windowLight)
    porchShader(s)
    bounceShader(s)
  }
  syncMaterialVariants(material)
  // Vehicles borrow the street probe after the capture, while the fleet
  // is excluded from all six faces. No additional cube renders are needed.
  vehicleGlass.customProgramCacheKey=()=>'vehicle-glass'
  vehicleGlass.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{streetSky,lastSky,streetMix,streetReady,streetCenter,lastCenter,streetBox,lastBox})
    s.fragmentShader=`
      uniform samplerCube streetSky, lastSky;
      uniform float streetMix, streetReady;
      uniform vec3 streetCenter, lastCenter;
      uniform mat3 streetBox, lastBox;
      ${boxProjection}
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 ray=transformDirectionByInverseViewMatrix(reflect(-eye,normal),viewMatrix);
      // Tinted panes: dark when looked into, a mirror of the street along
      // the side.
      float grazing=pow(1.-max(0.,dot(eye,normal)),3.);
      float distant=smoothstep(22.,35.,length(vViewPosition));
      if(gl_FrontFacing&&streetReady>.5){
        vec3 pos=carWorld();
        vec3 reflected=textureLod(streetSky,boxRay(pos,ray,streetCenter,streetBox,.9),1.3).rgb;
        if(streetMix<1.)reflected=mix(textureLod(lastSky,boxRay(pos,ray,lastCenter,lastBox,.9),1.3).rgb,reflected,streetMix);
        outgoingLight=mix(outgoingLight,reflected,(.13+.72*grazing)*(1.-distant));
      }
      float side=1.-smoothstep(.09,.32,abs(transformDirectionByInverseViewMatrix(normal,viewMatrix).y));
      diffuseColor.a=mix(.62+.08*side+.3*grazing,1.,distant);
      if(!gl_FrontFacing){
        outgoingLight*=.32;
        diffuseColor.a=.67;
      }
      #include <opaque_fragment>
    `)
  }
  syncMaterialVariants(vehicleGlass)
  const actorVisible:boolean[]=[]
  let lastWeather='',lastQuarter=-1,lastKey=''
  let currentSky:Atmosphere|null=null,currentEyeY=0,currentFace=0,currentProbe:CourtyardProbe|null=null
  let lastEyeX=0,lastEyeZ=0,lastTime=0,moveSpeed=0,probeMs=0
  function capture(sky:Atmosphere,render:()=>void){
    const t0=performance.now()
    // Auxiliary views borrow the last shadow map and must not consume a
    // pending main camera refresh or capture the player across six frames.
    const old=renderer.shadowMap.autoUpdate,pendingShadow=sky.sun.shadow.needsUpdate
    const target=renderer.getRenderTarget(),side=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
    renderer.shadowMap.autoUpdate=false
    sky.sun.shadow.needsUpdate=false
    // The lens halo belongs to the viewer, not to a cube face. Baking
    // it in the probe also compiles a second additive shader at dusk.
    const halo=glow.visible
    glow.visible=false
    setMaterialVisible(material,false)
    probePass.value=1
    actorVisible.length=actors.length
    for(let i=0;i<actors.length;i++){
      actorVisible[i]=actors[i].visible
      actors[i].visible=false
    }
    try{render()}
    finally{
      probePass.value=0
      renderer.setRenderTarget(target,side,level)
      glow.visible=halo
      setMaterialVisible(material,true)
      for(let i=0;i<actors.length;i++)actors[i].visible=actorVisible[i]
      renderer.shadowMap.autoUpdate=old
      sky.sun.shadow.needsUpdate=pendingShadow
      probeMs+=performance.now()-t0
    }
  }
  const renderCourtyardFace=(face:number,view:T.PerspectiveCamera)=>{
    const incomplete=leftOut(renderer)
    renderer.setRenderTarget(currentProbe!.target,face)
    withFrustumCull(view,scene,()=>renderer.render(scene,view))
    discardDepth(renderer)
    return !incomplete()
  }
  const runCourtyardProbe=()=>{currentProbe!.update(lastKey,renderCourtyardFace)}
  const renderStreetFace=()=>{
    const view=camera.children[currentFace] as T.PerspectiveCamera
    renderer.setRenderTarget(staging,currentFace)
    withFrustumCull(view,scene,()=>renderer.render(scene,view))
    discardDepth(renderer)
  }
  const captureStreet=(face:number,x:number,z:number)=>{
    if(face===0){
      camera.position.set(x,currentEyeY+1.3,z)
      camera.updateMatrixWorld()
      measureBox(world,x,camera.position.y,z,nextBox)
    }
    // Generate mipmaps only when all faces belong to the new location.
    staging.texture.mipmapsAutoUpdate=face===5
    const incomplete=leftOut(renderer)
    currentFace=face
    capture(currentSky!,renderStreetFace)
    return !incomplete()
  }
  const swapStreet=()=>{
    const previous=active
    active=staging
    staging=previous
    lastCenter.value.copy(streetCenter.value)
    lastSky.value=previous.texture
    streetSky.value=active.texture
    streetCenter.value.copy(camera.position)
    lastBox.value.copy(streetBox.value)
    streetBox.value.copy(nextBox)
  }
  function refresh(eye:T.Vector3,sky:Atmosphere,settled:boolean){
    ready.value=streetReady.value=0
    courtyardBusy=false
    if(!sky.quality||!probesEnabled){roaming.reset();return}
    const quarter=Math.round(sky.hour*4)
    if(sky.look!==lastWeather||quarter!==lastQuarter){
      lastWeather=sky.look
      lastQuarter=quarter
      lastKey=sky.look+':'+quarter
    }
    const key=lastKey
    const radius=Math.hypot(eye.x,eye.z+145)
    if(radius<77){
      let probe:CourtyardProbe|undefined
      for(let i=0;i<probes.length;i++){
        if(!probes[i].ready(key)){probe=probes[i];break}
      }
      if(probe&&settled){
        currentProbe=probe
        capture(sky,runCourtyardProbe)
      }
      for(let i=0;i<probes.length;i++){
        if(!probes[i].ready(key)){courtyardBusy=true;break}
      }
      ready.value=Number(!courtyardBusy)
      if(probe)settled=false
    }
    if(radius<23){roaming.reset();return}
    const now=performance.now()*.001
    if(lastTime>0){
      const dt=now-lastTime
      if(dt>.004&&dt<.25){
        const instant=Math.hypot(eye.x-lastEyeX,eye.z-lastEyeZ)/dt
        if(instant<60)moveSpeed+=(instant-moveSpeed)*Math.min(1,dt*6)
      }else if(dt>=.25)moveSpeed=0
    }
    lastEyeX=eye.x;lastEyeZ=eye.z;lastTime=now
    currentSky=sky
    currentEyeY=eye.y
    roaming.update(eye.x,eye.z,key,settled,captureStreet,swapStreet,moveSpeed)
    streetMix.value=roaming.mix
    streetReady.value=Number(roaming.available)
  }
  return {refresh,ready,streetReady,streetCenter,takeProbeMs(){const ms=probeMs;probeMs=0;return ms},road:{streetSky,streetReady,streetCenter,lastSky,lastCenter,streetMix,streetBox,lastBox},get busy(){return courtyardBusy||roaming.busy}}
}
