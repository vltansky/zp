import * as T from 'three'
import {limit,selectPorches,type PorchLamp} from './porchLights.ts'

const emitters={value:Array.from({length:limit},()=>new T.Vector4())}
const shields={value:Array.from({length:limit},()=>new T.Vector4())}
const active={value:0}

// Refresh after the camera moves, before both reflection and main passes.
// Keep the original four road lights independent of door density.
export function updatePorches(sources:PorchLamp[],eye:T.Vector3,day:number){
  active.value=0
  if(day>=1)return
  for(const {source,weight} of selectPorches(sources,eye)){
    const {x,y,z,nx,nz,kind}=source
    const hood=kind==='hood'||kind==='round'
    const radius=kind==='globe'?.145:kind==='round'?.13:.112
    const i=active.value++
    emitters.value[i].set(x,y,z,weight*(1-day)**1.5)
    shields.value[i].set(nx,nz,radius,hood?1:0)
  }
}

type Program=Parameters<T.MeshStandardMaterial['onBeforeCompile']>[0]
export function porchShader(s:Program,lens=false){
  Object.assign(s.uniforms,{porchEmitter:emitters,porchShield:shields,porchCount:active})
  s.fragmentShader=`
    uniform vec4 porchEmitter[${limit}],porchShield[${limit}];
    uniform int porchCount;
  `+s.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    if(porchCount>0 && dot(vViewPosition,vViewPosition)<4096.){
      vec3 porchPosition=cameraPosition-transpose(mat3(viewMatrix))*vViewPosition;
      vec3 porchNormal=transpose(mat3(viewMatrix))*normal;
      for(int k=0;k<${limit};k++){
        if(k>=porchCount)break;
        vec4 lamp=porchEmitter[k];
        vec3 dp=porchPosition-lamp.xyz;
        float r2=dot(dp,dp);
        if(r2>=25.)continue;
        vec4 fixture=porchShield[k];
        float front=dot(dp.xz,fixture.xy);
        vec3 bulb=mix(vec3(1.,.565,.252),vec3(1.,.742,.471),fixture.w);
        ${lens?`
        float glass=(1.-smoothstep(fixture.z-.014,fixture.z+.014,sqrt(r2)))*smoothstep(-.03,.02,front);
        float dome=.44+.56*smoothstep(-fixture.z,fixture.z,dp.y);
        totalEmissiveRadiance+=lamp.w*glass*bulb*dome*1.95;`:''}
        // Limit light behind the wall and above a projecting rain hood.
        float baffle=smoothstep(-.42,-.21,front)*(1.-smoothstep(.075,mix(1.28,.56,fixture.w),dp.y));
        vec3 toLight=vec3(fixture.x,.0,fixture.y)*.24-dp;
        float d2=dot(toLight,toLight);
        float incidence=max(0.,dot(porchNormal,toLight)*inversesqrt(d2+.04));
        float decay=(1.-smoothstep(9.,25.,r2))/(d2+.91);
        float flux=lamp.w*baffle*decay*(.32+incidence)*1.84;
        ${lens?'flux*=1.-.88*glass;':''}
        reflectedLight.directDiffuse+=flux*bulb*diffuseColor.rgb;
      }
    }
  `)
}

export function lightWall(m:T.MeshStandardMaterial,lens=false){
  const compile=m.onBeforeCompile.bind(m)
  const key=m.customProgramCacheKey()
  // Preserve the source callback and its identity when the tile's
  // wall shading clones the shared palette and wraps this callback.
  m.customProgramCacheKey=()=>key+(lens?'-porch-lens':'-porch')
  m.onBeforeCompile=(s,r)=>{
    compile(s,r)
    porchShader(s,lens)
  }
}
