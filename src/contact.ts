import * as T from 'three'

// With `stamped`, the red channel of the instance colour scales each stamp's
// opacity instead of tinting it, so one pool can hold soft blobs and dense
// tyre cores. The falloff is closer to a Gaussian than the plain decal, so
// a small, opaque tyre ellipse still has a soft rim.
export function contact(stamped=false){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const g=canvas.getContext('2d')!,shade=g.createRadialGradient(32,32,0,32,32,32)
  if(stamped){
    // Pure black: an unlit warm tint is brighter than asphalt at night
    // and read as a glowing halo around parked cars.
    shade.addColorStop(0,'#000000f0');shade.addColorStop(.3,'#000000e0');shade.addColorStop(.55,'#000000a0')
    shade.addColorStop(.78,'#00000040');shade.addColorStop(1,'#00000000')
  }else{
    shade.addColorStop(0,'#0c0804ee');shade.addColorStop(.56,'#110e0ac0');shade.addColorStop(1,'#100c0400')
  }
  g.fillStyle=shade;g.fillRect(0,0,64,64)
  const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
  if(stamped){
    m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','diffuseColor.a*=vColor.r;')}
    m.customProgramCacheKey=()=>'contact-stamped'
  }
  return m
}

// Opacity of the broad blob under a car. In sunlight the shadow map draws
// the cast shadow and the blob is only ambient occlusion; at night it is
// the only thing that sets the car on the road.
export function contactStrength(night:number){
  return .69+.075*night
}
