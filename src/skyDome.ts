import * as T from 'three'
import {ATMOSPHERE_LUT_MAX} from './atmosphereLut.ts'

// Shared sky-haze uniforms bound directly to Three's BackgroundCubeMaterial so
// `low` quality (no post pass) gets the exact same sunset/horizon/sun-disc sky
// as `medium`/`high`, and semi-transparent trolley wires blend over the hazed
// sky instead of raw blue panorama pixels.
const fallbackLut=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1,T.RGBAFormat,T.UnsignedByteType)
fallbackLut.needsUpdate=true

export const skyDomeUniforms={
  skyAtmosphereLut:{value:fallbackLut as T.DataTexture},
  skySunDir:{value:new T.Vector3(0,1,0)},
  skySunTint:{value:new T.Color(1,1,1)},
  skyGlow:{value:0},
  skyDisc:{value:0},
  skyNight:{value:0},
  skyHazeOn:{value:0},
}

const skyHazeGLSL=`
uniform sampler2D skyAtmosphereLut;
uniform vec3 skySunDir,skySunTint;
uniform float skyGlow,skyDisc,skyNight,skyHazeOn;
vec4 sampleSkyAtmosphere(vec3 ray){
  vec2 sunXZ=skySunDir.xz;
  float sunLen=length(sunXZ);
  vec2 rayXZ=ray.xz;
  float rayLen=length(rayXZ);
  float cosAz=sunLen>.0001&&rayLen>.0001?clamp(dot(rayXZ/rayLen,sunXZ/sunLen),-1.,1.):0.;
  float u=cosAz*.5+.5;
  float v=sqrt(clamp(max(ray.y,0.),0.,1.));
  return texture2D(skyAtmosphereLut,vec2(u,v));
}
vec3 applySkyHaze(vec3 color,vec3 dir){
  vec3 ray=normalize(dir);
  vec4 atm=sampleSkyAtmosphere(ray);
  float air=smoothstep(.38,.6,(color.b-color.r)/max(color.b,.001));
  float bleached=smoothstep(.1,.42,dot(color,vec3(.2126,.7152,.0722)));
  color*=mix(vec3(1.),vec3(.52,.63,.78),air*bleached*skyDisc*(1.-skyNight)*(1.-skyGlow));
  vec3 hazed=mix(color,atm.rgb*${ATMOSPHERE_LUT_MAX.toFixed(1)},atm.a);
  float c=dot(ray,normalize(skySunDir));
  float blue=smoothstep(.1,.32,(color.b-color.r)/max(color.b,.001));
  float rise=smoothstep(-.02,.015,skySunDir.y)*skyDisc;
  float core=smoothstep(.99955,.99972,c)*mix(.2,1.,blue);
  float corona=pow(max(c,0.),500.)*2.4+pow(max(c,0.),60.)*.45+pow(max(c,0.),10.)*mix(.05,.1,skyGlow);
  vec3 light=skySunTint*mix(vec3(1.),vec3(1.,.9,.75),skyGlow);
  return hazed+light*rise*(core*22.+corona*mix(.55,1.,blue));
}
`

let patched=false
function patchBackgroundCube(){
  if(patched)return
  patched=true
  const lib=T.ShaderLib.backgroundCube
  Object.assign(lib.uniforms,skyDomeUniforms)
  if(!lib.fragmentShader.includes('applySkyHaze')){
    lib.fragmentShader=lib.fragmentShader
      .replace('void main() {',`${skyHazeGLSL}\nvoid main() {`)
      .replace('gl_FragColor = texColor;',`if(skyHazeOn>.5)texColor.rgb=applySkyHaze(texColor.rgb,vWorldDirection);\n\tgl_FragColor = texColor;`)
  }
}

// Rebind the cloned uniforms on Three's internal BackgroundCubeMaterial once
// and unwrap immediately so steady-state draw calls pay zero wrapper overhead.
const installed=new WeakSet<T.WebGLRenderer>()
export function installSkyDome(renderer:T.WebGLRenderer){
  patchBackgroundCube()
  if(installed.has(renderer))return
  installed.add(renderer)
  const arm=()=>{
    const direct=renderer.renderBufferDirect
    renderer.renderBufferDirect=(camera,scene,geometry,material,object,group)=>{
      if(material.name==='BackgroundCubeMaterial'){
        Object.assign((material as T.ShaderMaterial).uniforms,skyDomeUniforms)
        renderer.renderBufferDirect=direct
      }
      direct.call(renderer,camera,scene,geometry,material,object,group)
    }
  }
  arm()
  renderer.domElement?.addEventListener?.('webglcontextrestored',arm)
}
