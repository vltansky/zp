import * as T from 'three'
import {device} from './deviceProfile.ts'
import {snowRooms,snowShelter} from './snowShelter.ts'
import {snowPowder,snowRule} from './snowCover.ts'

// Lays the snow of snowCover.ts inside Three's shader chunks. Kept apart from it
// so that the workers, which build geometry, do not carry the shader library.
const lay=(rough:string)=>`
#ifndef SNOW_OWN
{
  vec3 snowUp=viewMatrix[1].xyz;
  float snowFace=dot(nonPerturbedNormal,snowUp);
  if(snowFace>.2&&snowRule.x>0.&&diffuseColor.a>.6){
    vec3 snowAt=cameraPosition+vec3(dot(viewMatrix[0].xyz,-vViewPosition),dot(viewMatrix[1].xyz,-vViewPosition),dot(viewMatrix[2].xyz,-vViewPosition));
    float snowLay=0.;
    #if defined(USE_CLEARCOAT)
      // A driven car keeps it on the flat of the roof and loses it elsewhere.
      snowLay=.93*smoothstep(.955,.992,snowFace);
    #elif defined(ALPHA_TO_COVERAGE)
      // Needles and stems: it catches on the upper side of each spray.
      snowLay=.62*smoothstep(.2,.85,snowFace)*smoothstep(.25,.7,snowNoise(snowAt.xz*2.3+snowAt.y*1.9));
    #else
      // Only sloping faces need the irregular boundary. The noise
      // cannot move a horizontal cap or a steep wall into the blend.
      snowLay=step(.74,snowFace);
      if(snowFace>.25&&snowFace<.99){
        float snowRag=(snowNoise(snowAt.xz*3.1+snowAt.y)-.5)*.34+(snowNoise(snowAt.xz*13.+snowAt.y*5.)-.5)*.16;
        snowLay=smoothstep(.5,.74,snowFace+snowRag);
      }
    #endif
    snowLay*=underRoof(snowAt)?0.:snowRule.x*smoothstep(snowRule.y,snowRule.y+.35,length(vViewPosition));
    vec3 mound=snowSample(snowAt.xz*1.8);
    // #1 Procedural Noise: multi-octave fBm grit & road-slush dirt variation (2 octaves on mobile)
    float dirtN=${device.mobile
      ?'snowNoise(snowAt.xz*.42+snowAt.y*.15)*.65+snowNoise(snowAt.xz*1.35-snowAt.y*.4)*.35'
      :'snowNoise(snowAt.xz*.42+snowAt.y*.15)*.55+snowNoise(snowAt.xz*1.35-snowAt.y*.4)*.30+snowNoise(snowAt.xz*4.1)*.15'};
    float dirtMask=smoothstep(.58,.86,dirtN)*smoothstep(.98,.55,snowFace);
    vec3 snowTint=mix(${snowPowder}*(.83+.19*mound.x),vec3(.42,.40,.37),dirtMask*.52);
    // #9 Subsurface Scattering: cool blue internal scatter & velvety grazing Fresnel rim in clean snow
    vec3 snowView=normalize(vViewPosition);
    float snowFresnel=pow(1.-clamp(dot(normal,snowView),0.,1.),3.);
    float sssClean=1.-dirtMask*.85;
    vec3 snowSSS=mix(vec3(.72,.84,1.),vec3(.96,.98,1.),snowFace)*snowFresnel*.16*sssClean;
    ${device.mobile?'diffuseColor.rgb=mix(diffuseColor.rgb,snowTint+snowSSS,snowLay);':`
    // Crystalline snow micro-sparkle (view-dependent glints on nearby clean snow, desktop only)
    float snowDist=length(vViewPosition);
    float snowGlint=0.;
    if(snowDist<28.&&sssClean>.25){
      float gCell=snowHash(floor(snowAt.xz*18.5+snowAt.y*6.)+floor(snowView.xy*5.));
      float gFade=(1.-smoothstep(8.,28.,snowDist))*smoothstep(.55,.95,snowFace)*sssClean;
      snowGlint=smoothstep(.984,.999,gCell)*gFade*.95;
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,snowTint+snowSSS+vec3(.94,.97,1.)*snowGlint,snowLay);`}
    #if !defined(USE_CLEARCOAT) && !defined(ALPHA_TO_COVERAGE)
      if(snowRule.w<.5&&snowLay>0.&&length(vViewPosition)<24.){
        vec2 slope=mound.yz*(.18*snowLay*(1.-smoothstep(9.,24.,length(vViewPosition))));
        normal=normalize(normal-mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
      }
    #endif
    ${rough}
  }
}
#endif
`
const helpers=`
${snowShelter}
float snowHash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// Derivative of the same cubic value noise. Each octave needs four corner
// hashes for both slopes, instead of resampling at two offset positions.
vec3 snowSample(vec2 p){
  vec2 i=floor(p),f=fract(p),w=f*f*(3.-2.*f);
  float a=snowHash(i),b=snowHash(i+vec2(1.,0.));
  float c=snowHash(i+vec2(0.,1.)),d=snowHash(i+1.);
  vec2 slope=6.*f*(1.-f)*vec2(mix(b-a,d-c,w.y),mix(c-a,d-b,w.x));
  return vec3(mix(mix(a,b,w.x),mix(c,d,w.x),w.y),slope);
}
float snowNoise(vec2 p){return snowSample(p).x;}
vec2 snowGradient(vec2 p){return snowSample(p).yz;}
`
{
  const chunks=T.ShaderChunk as Record<string,string>
  const patch=(kind:'physical'|'lambert',rough:string)=>{
    chunks[`lights_${kind}_fragment`]=lay(rough)+chunks[`lights_${kind}_fragment`]
    chunks[`lights_${kind}_pars_fragment`]=helpers+chunks[`lights_${kind}_pars_fragment`]
  }
  patch('physical','roughnessFactor=mix(roughnessFactor,.94,snowLay);metalnessFactor*=1.-snowLay;')
  patch('lambert','')
  for(const name of ['physical','standard','lambert'] as const)Object.assign(T.ShaderLib[name].uniforms,{snowRule,snowRooms})
}
