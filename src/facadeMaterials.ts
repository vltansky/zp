import * as T from 'three'
import {device} from './deviceProfile.ts'
import {damp} from './wetness.ts'
import {aprilBlockAxis,aprilFacadeFinish} from './places/terrain/aprilBlockFinish.ts'
import brickNormal from '../assets/masonry_brick_n.webp'
import brickRoughness from '../assets/masonry_brick_r.webp'
import plasterNormal from '../assets/masonry_plaster_n.webp'
import plasterRoughness from '../assets/masonry_plaster_r.webp'
import stoneRoughness from '../assets/masonry_stone_r.webp'

type MasonryKind = 'brick' | 'plaster' | 'stone'

const loader=new T.TextureLoader()
function repeat(src:string,placeholder?:string){
  const texture:T.Texture=loader.load(src,loaded=>{
    // WebGL storage cannot grow from the placeholder to the final scan.
    // Drop only its GPU allocation so all shared materials retain the map.
    if(placeholder)loaded.dispose()
  })
  // Clones must have the final shader variant on the first frame. Until
  // decode finishes, a neutral texel prevents black highlights and relief.
  if(placeholder){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=1
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle=placeholder
    ctx.fillRect(0,0,1,1)
    texture.image=canvas
    texture.needsUpdate=true
  }
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.anisotropy=Math.min(8,device.anisotropy)
  return texture
}

// Baked by qa/facadeBake.mjs. The palette owns one shared relief for
// plaster and stone. Keep loading lazy so the geometry worker never
// creates images or textures when importing the masonry generator.
let grain:T.Texture|undefined
export function masonryMaterial(src:string,kind:MasonryKind){
  const map=repeat(src)
  map.colorSpace=T.SRGBColorSpace
  const brick=kind==='brick'
  const flat='rgb(128,128,255)'
  const normalMap=brick?repeat(brickNormal,flat):(grain??=repeat(plasterNormal,flat))
  const roughnessMap=repeat(brick?brickRoughness:kind==='stone'?stoneRoughness:plasterRoughness,'#fff')
  const scale=brick?.55:.24
  const material=new T.MeshStandardMaterial({map,normalMap,roughnessMap,vertexColors:true,
    roughness:brick?.86:.92,normalScale:new T.Vector2(scale,scale)})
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
  const strength=kind==='brick'?.6:1
  // Porous render darkens most when soaked; fired brick and dense stone less.
  const soak=kind==='plaster'?.36:kind==='brick'?.3:.24
  const [fadeStart,fadeEnd]=facadeDetailFade
  s.uniforms.facadeDamp=damp
  s.uniforms.facadeStrength={value:strength}
  s.uniforms.facadeSoak={value:soak}
  s.vertexShader='varying vec3 facadeSite;\nvarying vec2 aprilWallUV;\nvarying float vFacadeNear;\n'+aprilBlockAxis+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
    vec3 siteNormal=normalize(mat3(modelMatrix)*objectNormal);
    vec4 sitePoint=modelMatrix*vec4(transformed,1.);
    // x: metres along the wall, y: height, z: how vertical the face is.
    facadeSite=vec3(dot(sitePoint.xz,normalize(vec2(-siteNormal.z,siteNormal.x)+1e-4)),sitePoint.y,1.-abs(siteNormal.y));
    aprilWallUV=aprilBlockUV(sitePoint.xz);`).replace('#include <project_vertex>',`#include <project_vertex>
    vFacadeNear=1.-smoothstep(${fadeStart.toFixed(1)},${fadeEnd.toFixed(1)},length(mvPosition.xyz));`)
  s.fragmentShader='uniform float facadeDamp,facadeStrength,facadeSoak;\n'+weatherNoise+aprilFacadeFinish+s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    {
      float wall=smoothstep(.5,.9,facadeSite.z)*facadeStrength;
      // Evaluate derivatives in uniform control flow before distance branching.
      float streakFootprint=fwidth(facadeSite.x)*1.7;
      float aprilFootprint=fwidth(aprilWallUV.x);
      if(vFacadeNear>.001){
        vec2 site=facadeSite.xy;
        float broad=smoothstep(.28,.72,facadeNoise(site*vec2(.21,.27))*.62+facadeNoise(site*vec2(.73,.61)+17.)*.38);
        float column=facadeNoise(vec2(site.x*1.7,site.y*.055+3.1));
        float runs=facadeNoise(vec2(site.x*1.7+41.,site.y*.31));
        float streak=smoothstep(.5,.85,column)*smoothstep(.2,.7,runs);
        streak=mix(streak,.13,smoothstep(.4,1.,streakFootprint));
        broad=mix(.5,broad,vFacadeNear);
        streak=mix(.13,streak,vFacadeNear);
        vec3 tint=mix(vec3(1.05,1.035,1.),vec3(.78,.78,.8),broad);
        tint*=mix(vec3(1.),vec3(.66,.67,.7),streak);
        diffuseColor.rgb*=mix(vec3(1.),tint,wall);
        roughnessFactor=clamp(roughnessFactor+wall*(.06*(broad-.5)+.05*streak),0.,1.);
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
        mapN.xy*=normalScale*vFacadeNear;
        normal=normalize(tbn*mapN);
      }
      #undef USE_NORMALMAP_TANGENTSPACE
    #endif
    #include <normal_fragment_maps>`)
}
