import type * as T from 'three'
import {scanFace,type Living,type ScanFace} from './scanFace.ts'
import {winter} from './season.ts'
import {snowPowder} from './snowCover.ts'

// People draw after the sunflecks on the ground (.5 in sunflecks.ts), which would light
// their shoes as paving. Kept here: sunflecks.ts needs a page to load, tests have none.
export const overFlecks=1

export type ClothMeans={shirtMean:number;hairMean:number;legsMean:number;face:ScanFace}
/** Colour and strength of each dye: shirt or coat, hair or hat, trousers. */
export type Dyes=Record<'shirtDye'|'hairDye'|'legsDye',T.Vector4>

// Dye and snow of a scanned body. The crowd sends its dyes per instance, a
// player has a material of their own and sends them as uniforms.
export function scanCloth(s:T.WebGLProgramParametersWithUniforms,means:ClothMeans,own?:Dyes,living?:Living){
  scanFace(s,means.face,living)
  for(const key of ['shirtMean','hairMean','legsMean'] as const)s.uniforms[key]={value:means[key]}
  if(own)for(const key of ['shirtDye','hairDye','legsDye'] as const)s.uniforms[key]={value:own[key]}
  const dyes=`${own?'uniform':'flat varying'} vec4 shirtDye,hairDye,legsDye;
    flat varying float dusted;
    varying vec2 onBody;
    varying vec4 settled;
  `
  // The spare halves of the slope and the gaze carry the colour of the trousers.
  s.vertexShader=(own?'':'attribute vec4 dye;\nattribute vec4 crown;\n')+dyes+s.vertexShader.replace('#include <skinning_vertex>',`
    vec3 bound=${own?'(bindMatrix*vec4(position,1.)).xyz':'position/8000.'};
    #include <skinning_vertex>
    ${own?'':'shirtDye=dye;hairDye=crown;legsDye=vec4(walkSlope.zw,gaze.zw);'}
    dusted=fract(dot(shirtDye.rgb+hairDye.rgb*3.+legsDye.rgb*7.,vec3(91.7,53.1,37.9)));
    onBody=vec2(dot(skinWeight,step(abs(skinIndex-51.),vec4(.5))),dot(skinWeight,step(vec4(51.5),skinIndex)));
    settled=vec4(bound,normalize(objectNormal).y*smoothstep(1.2,1.4,bound.y));
  `)
  // A print that is faint on dark cloth would turn to blotches on a pale dye.
  // Alpha marks what may be dyed: hair or wool on the head, the shirt below
  // it, and half as strongly the trousers. Hair runs down the nape, where the
  // neck carries most of the weight; in winter a collar stands there instead.
  s.fragmentShader=dyes+`
    uniform float shirtMean,hairMean,legsMean;
    float woolHash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
    float flakes(vec3 p){
      vec3 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
      return mix(mix(mix(woolHash(i),woolHash(i+vec3(1,0,0)),f.x),mix(woolHash(i+vec3(0,1,0)),woolHash(i+vec3(1,1,0)),f.x),f.y),
        mix(mix(woolHash(i+vec3(0,0,1)),woolHash(i+vec3(1,0,1)),f.x),mix(woolHash(i+vec3(0,1,1)),woolHash(i+vec3(1,1,1)),f.x),f.y),f.z);
    }
  `+s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    float tag=diffuseColor.a,close=1.-smoothstep(3.,6.,length(vViewPosition));
    if(onBody.x>.5&&settled.z>.05)diffuseColor.rgb=livingEyes(diffuseColor.rgb,settled.xyz);
    float half_=onBody.y>.5?clamp(1.-abs(diffuseColor.a-.588)/.17,0.,1.):0.;
    float marked=smoothstep(.85,.4,diffuseColor.a)*(1.-half_),value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    diffuseColor.rgb=onBody.x>${winter?.5:.14}
      ?mix(diffuseColor.rgb,hairDye.rgb*min(value/hairMean,2.6),marked*hairDye.w)
      :mix(diffuseColor.rgb,shirtDye.rgb*min(.74*pow(value/shirtMean,1.-.5*smoothstep(.04,.25,dot(shirtDye.rgb,vec3(.33)))),1.2),marked*shirtDye.w);
    diffuseColor.rgb=mix(diffuseColor.rgb,legsDye.rgb*min(value/legsMean,1.9),smoothstep(.15,.7,half_)*legsDye.w);
    ${winter?`if(settled.w>.3&&snowRule.x>0.){
      // A light powder that the walk keeps shaking off, never a cap.
      float grain=flakes(settled.xyz*170.)*.5+flakes(settled.xyz*46.)*.5;
      float lies=smoothstep(.3,.95,settled.w)*(.25+.75*dusted);
      diffuseColor.rgb=mix(diffuseColor.rgb,${snowPowder},snowRule.x*.62*smoothstep(.92-.68*lies,1.38-.68*lies,grain+.16));
    }`:''}
    diffuseColor.a=1.;
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    // Skin has a little oil on it and an eye is wet; cloth is neither.
    float skin=onBody.x>.5?smoothstep(.95,.99,tag):0.;
    roughnessFactor=mix(mix(roughnessFactor,.58,skin),.16,wetEye);
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    if(close>0.&&wetEye<.5){
      // The photograph is the only record of the weave, the seams and the
      // strands: what is darker lies deeper. A lid hides the eye in it.
      vec2 ux=dFdx(vMapUv),uy=dFdy(vMapUv);
      vec3 grey=vec3(.2126,.7152,.0722),px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
      float deep=mix(.0055,.0012,skin)*(1.-lidded)*close*smoothstep(.1,.45,abs(dot(normal,normalize(vViewPosition)))),here=sqrt(dot(texture2D(map,vMapUv).rgb,grey));
      vec2 rises=deep*(vec2(sqrt(dot(texture2D(map,vMapUv+ux).rgb,grey)),sqrt(dot(texture2D(map,vMapUv+uy).rgb,grey)))-here);
      vec3 r1=cross(py,normal),r2=cross(normal,px);
      float det=dot(px,r1)*faceDirection;
      normal=normalize(abs(det)*normal-sign(det)*(rises.x*r1+rises.y*r2));
    }
  `).replace('#include <lights_physical_fragment>',`
    #include <lights_physical_fragment>
    // Black wool and hair swallow the sky's reflection between their threads;
    // as a smooth surface they would turn grey-green in the sun.
    float matte=mix(.22,1.,smoothstep(.004,.07,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))));
    material.specularColor*=matte;material.specularColorBlended*=matte;material.specularF90*=matte;
  `)
}
