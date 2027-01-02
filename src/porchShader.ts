import * as T from 'three'
import {bounceShader} from './bounceLight.ts'
import {lampWash,washUniforms} from './lampGrid.ts'
import {limit,pickPorches,type PorchLamp} from './porchLights.ts'
import {probePass} from './probePass.ts'
import {shopHour} from './shopHours.ts'

const emitters={value:Array.from({length:limit},()=>new T.Vector4())}
const shields={value:Array.from({length:limit},()=>new T.Vector4())}
const active={value:0}

let nightScale=0
const writePorch=(source:PorchLamp,weight:number)=>{
  const {x,y,z,nx,nz,kind}=source
  const hood=kind==='hood'||kind==='round'
  // Negative radii encode the half-width of a ceiling beam in the same two vectors.
  const radius=source.halfSpan?-source.halfSpan:kind==='globe'?.145:kind==='round'?.13:.112
  const i=active.value++
  emitters.value[i].set(x,y,z,weight*nightScale)
  shields.value[i].set(nx,nz,radius,source.shopRow!==undefined?2:hood?1:0)
}

let lastSources:PorchLamp[]|undefined,lastRev=-1,lastX=NaN,lastY=NaN,lastZ=NaN,lastDay=NaN,lastHour=NaN
// Refresh after the camera moves, before both reflection and main passes.
// Keep the original four road lights independent of door density.
export function updatePorches(sources:PorchLamp[],eye:T.Vector3,day:number,revision=-1){
  if(day>=1){active.value=0;lastDay=day;return}
  const hour=shopHour.value
  if(revision>=0&&revision===lastRev&&sources===lastSources&&day===lastDay&&hour===lastHour
    &&Math.abs(eye.x-lastX)<.01&&Math.abs(eye.y-lastY)<.01&&Math.abs(eye.z-lastZ)<.01)return
  lastRev=revision;lastSources=sources;lastX=eye.x;lastY=eye.y;lastZ=eye.z;lastDay=day;lastHour=hour
  active.value=0
  nightScale=(1-day)**1.5
  pickPorches(sources,eye,writePorch)
}

// A camera balances its white for the sun, so buff and grey plaster in full
// sun reads b* 3 to 10 in the August 2016 panoramas and read 7 to 16 here.
// Take half of the sun's tint off walls and trim, as the asphalt does. A low
// orange sun, cloud and the lamps below keep their own colour.
const wallBalance=`
    #if NUM_DIR_LIGHTS > 0
    {
      vec3 key=max(directionalLights[0].color,vec3(.0001));
      float balance=.55*smoothstep(.8,2.6,key.g)*smoothstep(.2,.36,key.b/key.r);
      vec3 neutral=mix(vec3(1.),dot(key,vec3(.2126,.7152,.0722))/key,balance);
      reflectedLight.directDiffuse*=neutral;
      reflectedLight.directSpecular*=neutral;
    }
    #endif`

type Program=Parameters<T.MeshStandardMaterial['onBeforeCompile']>[0]
// The ground has baked pools and no sampler to spare, so it skips the wash.
export function porchShader(s:Program,lens=false,wash=true){
  Object.assign(s.uniforms,{porchEmitter:emitters,porchShield:shields,porchCount:active,porchLens:{value:lens?1:0},inProbe:probePass,...washUniforms})
  s.fragmentShader=`
    uniform vec4 porchEmitter[${limit}],porchShield[${limit}];
    uniform int porchCount;
    uniform float porchLens,inProbe;
    ${wash?'uniform sampler2D lampWash;uniform vec2 lampCorner;uniform float lampPower;':''}
  `+s.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    ${wash?wallBalance:''}
    if(inProbe<.5&&(${wash?'lampPower>.001||':''}porchCount>0)){
    vec3 porchPosition=cameraPosition-transpose(mat3(viewMatrix))*vViewPosition;
    vec3 porchNormal=transpose(mat3(viewMatrix))*normal;
    ${wash?lampWash:''}
    if(porchCount>0 && dot(vViewPosition,vViewPosition)<4096.){
      for(int k=0;k<${limit};k++){
        if(k>=porchCount)break;
        vec4 lamp=porchEmitter[k];
        vec3 dp=porchPosition-lamp.xyz;
        float r2=dot(dp,dp);
        vec4 fixture=porchShield[k];
        if(r2>=(fixture.z<0.?81.:25.))continue;
        float front=dot(dp.xz,fixture.xy);
        if(fixture.z<0.){
          if(fixture.w>1.5){
            // A shop window is a broad source facing out across the pavement.
            // The front wall blocks the back half of the spill.
            if(front<0.||dp.y>0.)continue;
            float off=max(0.,abs(dot(dp.xz,vec2(fixture.y,-fixture.x)))+fixture.z);
            float pool=1.-smoothstep(.25,1.,off*off*.25+front*front*.038);
            float strength=lamp.w*pool*max(0.,porchNormal.y)*smoothstep(0.,.6,-dp.y);
            reflectedLight.directDiffuse+=strength*vec3(.42,.29,.16)*diffuseColor.rgb;
            continue;
          }
          // An overhead fitting lights both directions but only beneath the
          // soffit. Clip against the jambs even for the narrow pedestrian lanes.
          float across=abs(dot(dp.xz,vec2(fixture.y,-fixture.x)));
          if(dp.y>.38 || across> -fixture.z+.09 || abs(front)>4.)continue;
          float cone=(1.-smoothstep(2.,4.,abs(front)))*(1.-smoothstep(49.,81.,r2));
          float incidence=max(0.,dot(porchNormal,-dp)*inversesqrt(r2+.1));
          float strength=lamp.w*cone*(.29+incidence)*4.6/(r2+1.54);
          strength*=1.-smoothstep(-.13,.38,dp.y);
          reflectedLight.directDiffuse+=strength*vec3(1.,.764,.514)*diffuseColor.rgb;
          continue;
        }
        vec3 bulb=mix(vec3(1.,.565,.252),vec3(1.,.742,.471),fixture.w);
        float glass=0.;
        if(porchLens>.5){
          glass=(1.-smoothstep(fixture.z-.014,fixture.z+.014,sqrt(r2)))*smoothstep(-.03,.02,front);
          float dome=.44+.56*smoothstep(-fixture.z,fixture.z,dp.y);
          totalEmissiveRadiance+=lamp.w*glass*bulb*dome*1.95;
        }
        // Limit light behind the wall and above a projecting rain hood.
        float baffle=smoothstep(-.42,-.21,front)*(1.-smoothstep(.075,mix(1.28,.56,fixture.w),dp.y));
        vec3 toLight=vec3(fixture.x,.0,fixture.y)*.24-dp;
        float d2=dot(toLight,toLight);
        float incidence=max(0.,dot(porchNormal,toLight)*inversesqrt(d2+.04));
        float decay=(1.-smoothstep(9.,25.,r2))/(d2+.91);
        float flux=lamp.w*baffle*decay*(.32+incidence)*1.84;
        flux*=1.-.88*glass;
        reflectedLight.directDiffuse+=flux*bulb*diffuseColor.rgb;
      }
    }
    }
  `)
}

export function lightWall(m:T.MeshStandardMaterial,lens=false){
  const compile=m.onBeforeCompile.bind(m)
  const key=m.customProgramCacheKey()
  // Preserve the source callback and its identity when the tile's
  // wall shading clones the shared palette and wraps this callback.
  m.customProgramCacheKey=()=>key+'-porch'
  m.onBeforeCompile=(s,r)=>{
    compile(s,r)
    porchShader(s,lens)
    // Trim, balconies and signs. A wall with baked shade adds the light itself,
    // before that shade dims it.
    if(!s.aoMap)bounceShader(s)
  }
}
