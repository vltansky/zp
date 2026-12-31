import * as T from 'three'
import {rainfall,snowfall} from './wetness.ts'
import type {Batch} from './street.ts'

// Low fixtures reuse a slot in the four-light pool at a lower intensity.
// Key by position object so eviction also releases the fixture metadata.
const fixtures=new WeakSet<T.Vector3>()
export function localLamp(x:number,y:number,z:number){
  const lamp=new T.Vector3(x,y,z)
  fixtures.add(lamp)
  return lamp
}
const lampPower=(lamp:T.Vector3)=>fixtures.has(lamp)?12:88

export const nightPower={value:0}
// Use dipped lights during daytime showers without switching on the city.
export const beamLevel=(night:number)=>Math.max(night,.23*Math.min(1,rainfall.value+snowfall.value))
// The player's dipped beams for retroreflectors: lens height point, unit
// aim and power. driveLights.ts writes it each driven frame; the stamp lets
// readers drop a beam the player left behind on foot.
export const headBeam={origin:{value:new T.Vector3()},aim:{value:new T.Vector3(0,0,-1)},power:{value:0},stamp:0}
// optics.ts reads the HDR alpha channel as a surface mask for rain and
// water. Add light to RGB only, even when multiple beams cover one pixel.
export const lightBlend={
  blending:T.CustomBlending,
  blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor
} as const

const quad=new T.PlaneGeometry()
const facing=new T.Quaternion()

// Small camera-facing halos stay depth tested. Their apparent diameter has
// a pixel floor so a distant lens does not blink out between samples.
export const glow=new T.ShaderMaterial({
  transparent:true,depthWrite:false,...lightBlend,
  uniforms:{nightPower,rainfall,snowfall},
  vertexShader:`
    varying vec2 disk;
    varying float attenuation;
    void main(){
      vec4 p=modelViewMatrix*instanceMatrix[3];
      float reach=length(p.xyz);
      float extent=length(instanceMatrix[0].xyz);
      float size=extent+reach*.018;
      p.xy+=position.xy*size;
      attenuation=(1.-smoothstep(92.,310.,reach))*extent/size;
      disk=uv*2.-1.;
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader:`
    uniform float nightPower,rainfall,snowfall;
    varying vec2 disk;
    varying float attenuation;
    void main(){
      float r=dot(disk,disk);
      if(r>1.)discard;
      // Rain scatters the amber outer glow, keeping the hot core sharp.
      vec3 halo=vec3(1.,.39,.095)*((.058+.062*snowfall+.082*rainfall)*exp(-4.*r)+.4*exp(-26.*r));
      vec3 lamp=vec3(1.,.76,.36)*5.*exp(-195.*r);
      gl_FragColor=vec4((lamp+halo)*nightPower*attenuation,1.);
      #include <colorspace_fragment>
    }`
})

export function lens(batch:Batch,x:number,y:number,z:number,size=2.94){
  batch.stamp(quad,glow,x,y,z,size,size,size,facing,0xffffff)
}

export function streetTime(day:number){
  nightPower.value=(1-day)**1.4
  glow.visible=nightPower.value>.001
}

export function updateLamps(lights:T.PointLight[],lamps:T.Vector3[],p:T.Vector3,power:number){
  if(power<=0){
    for(const light of lights)light.intensity=0
    return
  }
  lamps.sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p))
  // A fixture must reach zero before its slot moves to a different pole.
  // The first excluded lamp sets the tie distance even in dense squares.
  const next=lamps[lights.length]
  const limit=next?Math.min(60,next.distanceTo(p)):60
  for(let i=0;i<lights.length;i++){
    const light=lights[i],lamp=lamps[i]
    const weight=lamp?T.MathUtils.smoothstep(limit-lamp.distanceTo(p),0,18):0
    light.intensity=weight?power*lampPower(lamp)*weight:0
    if(light.intensity)light.position.copy(lamp)
  }
}

// Reuse the dial texture for emission so the printed ticks stay dark.
export function backlit(material:T.MeshStandardMaterial){
  material.customProgramCacheKey=()=>'landmark-backlight'
  material.onBeforeCompile=shader=>{
    shader.uniforms.nightPower=nightPower
    shader.fragmentShader='uniform float nightPower;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance*=diffuseColor.rgb*nightPower;
    `)
  }
  return material
}
export const globeLight=backlit(new T.MeshStandardMaterial({emissive:0xffcb79,emissiveIntensity:2.4}))
