import * as T from 'three'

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
  Object.assign(shadow.camera,{left:-192,right:192,bottom:-192,top:192,near:5,far:480})
  shadow.camera.updateProjectionMatrix()
  let revision=-1
  return {
    set(sun:T.DirectionalLight,enabled:boolean){
      far.visible=far.castShadow=enabled&&supported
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
    }
  }
}
