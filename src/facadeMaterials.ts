import * as T from 'three'
import {device} from './deviceProfile.ts'
import {damp} from './wetness.ts'
import {aprilBlockAxis,aprilFacadeFinish} from './places/terrain/aprilBlockFinish.ts'
import {sharedTexture} from './textureCache.ts'
import brickNormal from '../assets/masonry_brick_n.webp'
import brickRoughness from '../assets/masonry_brick_r.webp'
import plasterNormal from '../assets/masonry_plaster_n.webp'
import plasterRoughness from '../assets/masonry_plaster_r.webp'
import stoneRoughness from '../assets/masonry_stone_r.webp'

type MasonryKind = 'brick' | 'plaster' | 'stone'

function repeat(src:string,srgb:boolean,placeholder?:string){
  const texture=sharedTexture(src,srgb,placeholder)
  texture.anisotropy=Math.min(8,device.anisotropy)
  return texture
}

/** Rain streaks, flaked paint and faded limewash, as a share of the home city's. Set once per map. */
export const wear={value:1}

// Baked by qa/facadeBake.mjs. The palette owns one shared relief for
// plaster and stone. Keep loading lazy so the geometry worker never
// creates images or textures when importing the masonry generator.
let grain:T.Texture|undefined
export function masonryMaterial(src:string,kind:MasonryKind){
  const map=repeat(src,true)
  const brick=kind==='brick'
  const flat='rgb(128,128,255)'
  const normalMap=brick?repeat(brickNormal,false,flat):(grain??=repeat(plasterNormal,false,flat))
  const roughnessMap=repeat(brick?brickRoughness:kind==='stone'?stoneRoughness:plasterRoughness,false,'#fff')
  const scale=brick?.74:.34
  const material=new T.MeshStandardMaterial({map,normalMap,roughnessMap,vertexColors:true,
    roughness:brick?.84:.90,normalScale:new T.Vector2(scale,scale)})
  // All masonry kinds share one compiled program; per-kind weathering strength
  // and rain soak factors are passed as uniforms to avoid redundant PSO builds.
  material.customProgramCacheKey=()=>'masonry'
  material.onBeforeCompile=s=>weather(s,kind)
  return material
}

type Program=Parameters<T.MeshStandardMaterial['onBeforeCompile']>[0]
// Break the metre-scale swatch repeat with world-space weathering that
// does not depend on UV layout: broad mottling a few metres across, plus
// vertical rain streaks running along the wall. The coordinate follows
// the wall direction, so streaks keep their width on any facade angle.
// Fine streaks converge to their mean once a pixel spans several of them.
const weatherNoise=`
  varying vec3 facadeSite;
  varying vec2 aprilWallUV;
  varying float vFacadeNear;
  float facadeHash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float facadeNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(facadeHash(i),facadeHash(i+vec2(1.,0.)),f.x),mix(facadeHash(i+vec2(0.,1.)),facadeHash(i+1.),f.x),f.y);
  }
`
const facadeDetailFade=[140,190] as const
function weather(s:Program,kind:MasonryKind){
  // The August 2016 panorama of 173 Sobornyi varies by L* 5 across its brick.
  const strength=kind==='brick'?.46:1
  // Porous render darkens most when soaked; fired brick and dense stone less.
  const soak=kind==='plaster'?.38:kind==='brick'?.32:.26
  const [fadeStart,fadeEnd]=facadeDetailFade
  s.uniforms.facadeDamp=damp
  s.uniforms.facadeWear=wear
  s.uniforms.facadeStrength={value:strength}
  s.uniforms.facadeSoak={value:soak}
  // Render is laid by hand and waves by a centimetre or two in a metre. Brick
  // is flat, and its relief read large would show giant bricks.
  s.uniforms.facadeWave={value:kind==='brick'?0:.18}
  s.vertexShader='varying vec3 facadeSite;\nvarying vec2 aprilWallUV;\nvarying float vFacadeNear;\n'+aprilBlockAxis+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
    vec3 siteNormal=normalize(mat3(modelMatrix)*objectNormal);
    vec4 sitePoint=modelMatrix*vec4(transformed,1.);
    // x: metres along the wall, y: height, z: how vertical the face is.
    facadeSite=vec3(dot(sitePoint.xz,normalize(vec2(-siteNormal.z,siteNormal.x)+1e-4)),sitePoint.y,1.-abs(siteNormal.y));
    aprilWallUV=aprilBlockUV(sitePoint.xz);`).replace('#include <project_vertex>',`#include <project_vertex>
    vFacadeNear=1.-smoothstep(${fadeStart.toFixed(1)},${fadeEnd.toFixed(1)},length(mvPosition.xyz));`)
  s.fragmentShader='uniform float facadeWear,facadeDamp,facadeStrength,facadeSoak,facadeWave;\n'+weatherNoise+aprilFacadeFinish+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    // The scan holds clay and joints in red and one random number per brick in
    // green. Real silicate brick is a patchwork: neighbours differ by a fifth,
    // and one in fifteen is burnt dark. The tile index moves the draw, so the
    // pattern of a 2.5 m scan never repeats along a wall.
    if(facadeWave<=0.){
      vec2 tile=floor(vMapUv);
      vec2 course=fwidth(vMapUv)*vec2(10.,32.);
      float crisp=1.-smoothstep(.4,1.15,max(course.x,course.y));
      float draw=fract(texture2D(map,vMapUv).g*17.31+facadeHash(tile+3.7)*7.);
      vec3 clay=mix(vec3(.74,.76,.8),vec3(1.2,1.17,1.1),draw);
      clay*=mix(1.,.62,step(.93,fract(draw*13.7)));
      clay=mix(vec3(1.),clay,crisp);
      // Dust fills old joints: across a street the walls read smoother.
      float face=mix(sampledDiffuseColor.r,.64,.3*smoothstep(12.,45.,length(vViewPosition)));
      diffuseColor.rgb*=face*clay/max(sampledDiffuseColor.rgb,vec3(.02));
    }`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    {
      float wall=smoothstep(.5,.9,facadeSite.z)*facadeStrength;
      // Evaluate derivatives in uniform control flow before distance branching.
      float streakFootprint=fwidth(facadeSite.x)*1.7;
      float aprilFootprint=fwidth(aprilWallUV.x);
      // Limewash fades in sections, not per brick. Keep the broad shifts
      // across the close/skyline boundary, even after fine relief fades.
      vec2 site=facadeSite.xy;
      float section=facadeNoise(site*vec2(.071,.038));
      vec3 wash=mix(vec3(.71,.74,.81),vec3(1.21,1.13,1.01),smoothstep(.23,.78,section));
      diffuseColor.rgb*=mix(vec3(1.),wash,wall*facadeWear);
      if(vFacadeNear>.001){
        float broad=smoothstep(.28,.72,facadeNoise(site*vec2(.21,.27))*.62+facadeNoise(site*vec2(.73,.61)+17.)*.38);
        float column=facadeNoise(vec2(site.x*1.7,site.y*.055+3.1));
        float runs=facadeNoise(vec2(site.x*1.7+41.,site.y*.31));
        float streak=smoothstep(.5,.85,column)*smoothstep(.2,.7,runs);
        streak=mix(streak,.13,smoothstep(.4,1.,streakFootprint));
        broad=mix(.5,broad,vFacadeNear);
        streak=mix(.13,streak,vFacadeNear)*facadeWear;
        vec3 tint=mix(vec3(1.05,1.035,1.),vec3(.78,.78,.8),broad);
        tint*=mix(vec3(1.),vec3(.66,.67,.7),streak);
        // Old render flakes around damp areas. A fine, filtered break at the
        // edge keeps the exposed coat from looking like a blurred stain.
        float grain=facadeNoise(site*vec2(5.8,7.2));
        grain=mix(grain,.5,smoothstep(.09,.32,streakFootprint));
        float scar=smoothstep(.87,1.06,broad*.7+grain*.48+streak*.32);
        vec3 lime=mix(vec3(1.14,1.12,1.08),vec3(.64,.57,.51),smoothstep(.22,.81,scar));
        tint*=mix(vec3(1.),lime,facadeWear*vFacadeNear*smoothstep(.01,.28,scar));
        tint*=1.-.28*streak;
        // Subtle road-spray and damp darkening near the base of vertical walls.
        float splash=(1.-smoothstep(0.,2.2,site.y))*smoothstep(.25,.75,facadeNoise(site*vec2(1.4,.9)+7.3));
        tint*=1.-.18*splash;
        diffuseColor.rgb*=mix(vec3(1.),tint,wall);
        roughnessFactor=clamp(roughnessFactor+wall*(.06*(broad-.5)+.05*streak-.08*splash),0.,1.);
        // Rain soaks walls unevenly: the old streak paths and the weathered
        // patches hold water longest, so a wet facade reads blotchy, not dimmed.
        float soaked=facadeDamp*mix(.5,1.,broad)*mix(.75,1.,streak);
        diffuseColor.rgb*=1.-facadeSoak*soaked;
        roughnessFactor=clamp(roughnessFactor-.24*soaked,0.,1.);
        if(aprilWallUV.x>15.&&aprilWallUV.x<211.&&aprilWallUV.y>-15.&&aprilWallUV.y< -3.){
          vec3 aprilColor=diffuseColor.rgb;
          float aprilRough=roughnessFactor;
          aprilWallFinish(aprilWallUV,site.y,wall,facadeDamp,aprilFootprint,aprilColor,aprilRough);
          diffuseColor.rgb=mix(diffuseColor.rgb,aprilColor,vFacadeNear);
          roughnessFactor=mix(roughnessFactor,aprilRough,vFacadeNear);
        }
      }else{
        // Past 190 m procedural weathering is sub-pixel: converge to its area mean.
        diffuseColor.rgb*=mix(vec3(1.),vec3(.87456,.86857,.8649),wall);
        roughnessFactor=clamp(roughnessFactor+wall*.0065,0.,1.);
        float soaked=facadeDamp*.586875;
        diffuseColor.rgb*=1.-facadeSoak*soaked;
        roughnessFactor=clamp(roughnessFactor-.24*soaked,0.,1.);
      }
    }`).replace('#include <normal_fragment_maps>',`
    // Fade and skip close-up micro-relief normal mapping past 190 m while keeping
    // the #include anchor at top-level for downstream bondShader and skyline hooks.
    #ifdef USE_NORMALMAP_TANGENTSPACE
      if(vFacadeNear>.001){
        vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
        #if defined( USE_PACKED_NORMALMAP )
          mapN=vec3(mapN.xy,sqrt(saturate(1.-dot(mapN.xy,mapN.xy))));
        #endif
        mapN.xy*=normalScale;
        // The same relief read nine times larger, seen only in raking light.
        if(facadeWave>0.)mapN.xy+=facadeWave*(texture2D(normalMap,vNormalMapUv*.11+.37).xy*2.-1.);
        mapN.xy*=vFacadeNear;
        normal=normalize(tbn*mapN);
      }
      #undef USE_NORMALMAP_TANGENTSPACE
    #endif
    #include <normal_fragment_maps>`)
}
