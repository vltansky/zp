import {leafSpray} from './leafSpray.ts'
import {crownLamps} from './lampGrid.ts'
import * as T from 'three'
import {texture} from './surface.ts'
import oak from '../assets/oak_diffuse.png'
import linden from '../assets/linden1_diffuse.png'
import lindenAlt from '../assets/linden0_diffuse.png'
import beech from '../assets/beech_diffuse.png'
import fir from '../assets/fir_diffuse.png'
import oakNormal from '../assets/oak_normal.png'
import lindenNormal from '../assets/linden1_normal.png'
import lindenAltNormal from '../assets/linden0_normal.png'
import beechNormal from '../assets/beech_normal.png'
import firNormal from '../assets/fir_normal.png'
import shape from '../assets/tree_volume_normal.png'
import chestnut from '../assets/chestnut_diffuse.png'
import acacia from '../assets/acacia_diffuse.png'
import maple from '../assets/maple_diffuse.png'
import elm from '../assets/elm_diffuse.png'
import poplar from '../assets/poplar_diffuse.png'
import birch from '../assets/birch_diffuse.png'
import mulberry from '../assets/mulberry_diffuse.png'
import chestnutNormal from '../assets/chestnut_normal.png'
import acaciaNormal from '../assets/acacia_normal.png'
import mapleNormal from '../assets/maple_normal.png'
import elmNormal from '../assets/elm_normal.png'
import poplarNormal from '../assets/poplar_normal.png'
import birchNormal from '../assets/birch_normal.png'
import mulberryNormal from '../assets/mulberry_normal.png'

const volume=texture(shape,false)
const maps=[oakNormal,lindenNormal,lindenAltNormal,beechNormal,firNormal,chestnutNormal,acaciaNormal,mapleNormal,elmNormal,poplarNormal,birchNormal,mulberryNormal]

// Rooted grass has no crown. Its lighting remains independent of the canopy.
export const upright:T.Material['onBeforeCompile']=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\nnormal=mat3(viewMatrix)*vec3(0.,1.,0.);')
}

// Leaf clumps: jittered cells in the crown's UV space. Real broadleaf crowns
// are lobed, with sky between the lobes. Colour and shadow passes share the
// cells, so the light that passes a gap also reaches the ground as a fleck.
const clumpCode=`
  varying float clumpSeed;
  vec2 clumpHash(vec2 p){
    p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));
    return fract(sin(p)*43758.5453);
  }
  // xy: offset from this fragment to the nearest clump centre, z: distance.
  vec3 clump(vec2 uv){
    vec2 q=uv*vec2(7.4,8.6)+clumpSeed;
    vec2 cell=floor(q),f=fract(q);
    vec3 best=vec3(0.,0.,9.);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=vec2(float(i),float(j)),h=clumpHash(cell+o);
      vec2 r=o+.15+.7*h-f;
      float d=length(r)*(.78+.44*fract(h.x*7.13+h.y));
      if(d<best.z)best=vec3(r,d);
    }
    return best;
  }
  // Leaf-scale value noise, about 40 sprays across the card.
  float sprayNoise(vec2 uv){
    vec2 q=uv*vec2(37.,43.)+clumpSeed,i=floor(q),f=fract(q);
    f=f*f*(3.-2.*f);
    return mix(mix(clumpHash(i).x,clumpHash(i+vec2(1.,0.)).x,f.x),
      mix(clumpHash(i+vec2(0.,1.)).x,clumpHash(i+1.).x,f.x),f.y);
  }
  // Gaps open between clumps, more often toward the rim of the crown than
  // in its dense core. Dark texels at a clump edge go first and leaf-scale
  // noise frays the rest, so a hole outline follows sprays instead of the
  // round cell; without the noise the gaps read as cut-out bubbles.
  float clumpGap(vec3 c,vec2 uv,vec3 texel,float core){
    float fray=(sprayNoise(uv)-.5)*.42;
    return smoothstep(0.,.05,c.z+(.34-texel.g)*.75+fray-mix(.56,.76,clamp(core*2.-1.,0.,1.)));
  }
`
const clumpSeedCode=`
  clumpSeed=fract(dot(instanceMatrix[3].xz,vec2(.1371,.0713)))*31.;`
// Wind: survey crowns lean and recover about a fixed breeze, each with its
// own phase; the stem and fork stay put because the sway grows with height
// above the crown foot. Colour and shadow passes share this code and clock.
// ?reference captures keep the shader without sway so frames stay comparable.
const windTime={value:0}
// Advance once before shadow rendering. A per-material clock can move a
// branch between the sun's depth pass and the player's colour pass.
export function advanceWind(dt:number,rain:boolean){
  windTime.value+=dt*(rain?1.65:1)
}
const still=new URLSearchParams(globalThis.location?.search).has('reference')
const windCode=still?'':`
  if(crownFoot!=0.){
    vec3 c0=instanceMatrix[0].xyz,c1=instanceMatrix[1].xyz,c2=instanceMatrix[2].xyz;
    float phase=dot(instanceMatrix[3].xz,vec2(.071,.053));
    float lift=clamp(position.y+.5,0.,1.);
    float gust=.6*sin(windTime*.83+phase)+.4*sin(windTime*2.1+phase*1.7);
    float flutter=sin(windTime*3.7+phase*2.3+position.x*5.+position.z*7.);
    vec3 drift=(vec3(.8,0.,.6)*gust+vec3(-.6,.25,.8)*.35*flutter)*.021*length(c1)*lift*lift;
    #ifdef LEAF_SHOOT
      float rustle=sin(windTime*6.8+phase+dot(position.xz,vec2(18.,23.)));
      drift+=vec3(.55*flutter,rustle,.48*rustle)*.011*length(c1)*uv.y*uv.y;
    #endif
    // Back to card space: instance columns are orthogonal (rotation x scale).
    transformed+=vec3(dot(drift,c0)/dot(c0,c0),dot(drift,c1)/dot(c1,c1),dot(drift,c2)/dot(c2,c2));
  }`
const windUniforms=(s:{uniforms:Record<string,T.IUniform>})=>{s.uniforms.windTime=windTime}
// Metres to the edge of the detailed crowns, zero where they are off. The
// plain and the detailed crown of one tree cross over the last fifth.
export const fineRange={value:0}
const fineCode=`
  float fineFade(){
    vec3 toEye=cameraPosition-(modelMatrix*instanceMatrix[3]).xyz;
    toEye.y=max(0.,abs(toEye.y)-length(instanceMatrix[1].xyz)*.55);
    return fineRange>0.?1.-smoothstep(fineRange*.8,fineRange,length(toEye)):0.;
  }
`
// A crown with no coverage left collapses, so its leaves cost no pixels.
const dropHidden=`#include <project_vertex>
  if(coverage<=0.)gl_Position=vec4(0.,0.,-2.,1.);`
// Same gaps for the sun's shadow map. Default depth material would cast
// the solid card outline.
const shadows=new WeakMap<T.Material,T.Material>()
export const leafShadow=(m:T.Material)=>shadows.get(m)

// Order matches Species in treeSurvey.ts and canopyCards.
export const leaves=[oak,linden,lindenAlt,beech,fir,chestnut,acacia,maple,elm,poplar,birch,mulberry].map((src,i)=>{
  const m=new T.MeshStandardMaterial({map:texture(src),side:T.DoubleSide,alphaTest:.28,alphaToCoverage:true,roughness:.86})
  const detail=texture(maps[i],false)
  // Lobes split the even leaf mass of the Streets GL broadleaf maps. The
  // baked local crowns already carry their own limbs, gaps and inner shade,
  // and conifers keep their layered card. The Streets GL maps are also
  // greener than the dusty olive of the baked crowns: drop a quarter of
  // their saturation.
  const lobed=i<4,dusty=i<5
  // Shadow depth keeps the silhouette and wind sway without the 9-tap clump
  // Voronoi loop or extra volume-normal fetch; sunflecks.ts renders canopy
  // light spots separately, so all 12 species share one cheaper depth program.
  const depth=new T.MeshDepthMaterial({map:m.map,alphaTest:.5,side:T.DoubleSide})
  depth.onBeforeCompile=s=>{
    windUniforms(s)
    s.vertexShader='attribute float crownFoot; uniform float windTime;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+windCode)
  }
  depth.customProgramCacheKey=()=>'leaf-depth'
  depth.userData.sway=true
  shadows.set(m,depth)
  // Every leaf material shares the onBeforeCompile source, Three's default
  // program key. Keep the lobed, dense and desaturated variants apart.
  m.customProgramCacheKey=()=>(lobed?'leaf-lobed':'leaf-dense')+(dusty?'-dusty':'')
  m.onBeforeCompile=s=>{
    // The same two fields work on full trees and cropped branches. Use a
    // common upward bias so intersecting cards do not alternate lit/dark faces.
    s.uniforms.crownNormal={value:volume}
    s.uniforms.leafNormal={value:detail}
    windUniforms(s)
    s.uniforms.fineRange=fineRange
    s.vertexShader='attribute float crownFoot,crownRise,backed,fine; uniform float windTime,fineRange; varying float rimFade,crownHue,coverage,canopyLevel; varying vec3 crownRight;'+(lobed?'varying float clumpSeed;':'')+fineCode+s.vertexShader.replace('#include <project_vertex>',dropHidden).replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      rimFade=crownFoot;canopyLevel=crownRise;${windCode}
      // Fade the whole image as one unit before the eye passes below it.
      // Keep the depth proxy independent of eye position for cached shadows.
      vec3 axisToEye=cameraPosition-(modelMatrix*instanceMatrix[3]).xyz;
      float radius=clamp(length(instanceMatrix[1].xyz)*.55,2.8,12.);
      axisToEye.y=max(0.,axisToEye.y-radius);
      coverage=backed>.5?smoothstep(.82,1.7,length(axisToEye)/radius):1.;
      if(fine>6.5)coverage=min(coverage,1.-fineFade());
      crownHue=.5;
      #ifdef USE_INSTANCING
        crownHue=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);
      #endif
      crownRight=normalize(mat3(modelViewMatrix)*instanceMatrix[0].xyz);${lobed?clumpSeedCode:''}`)
    s.fragmentShader=`uniform sampler2D crownNormal;
      uniform sampler2D leafNormal;
      varying vec3 crownRight;
      varying float rimFade,crownHue,coverage,canopyLevel;
      ${lobed?'#define LEAF_CLUMPS\n'+clumpCode:''}
    `+s.fragmentShader.replace('#include <alphatest_fragment>',`
      float viewDist=length(vViewPosition);
      vec3 viewDir=vViewPosition/max(viewDist,1e-4);
      // Gate clump Voronoi, spray noise, and leaf normal-map relief together
      // from 45 m to 110 m so distant crowns skip multi-tap loops and fetches.
      float detailFade=1.-smoothstep(45.,110.,viewDist);
      ${dusty?'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.75)*vec3(1.02,1.,.9);':''}
      // Only the survey hull supplies crownFoot. Plain branch and shrub
      // quads get the WebGL default zero and retain their authored edges.
      // The other two crossed planes retain the silhouette when viewed
      // edge-on. Suppress the paper-thin bright stripe at the summit.
      if(rimFade!=0.){
        // Street trees of one row differ in hue, not only in brightness:
        // dusty olive crowns beside cooler deep green ones.
        float hue=crownHue*2.-1.;
        diffuseColor.rgb*=hue>0.?mix(vec3(1.),vec3(1.09,1.02,.76),hue):mix(vec3(1.),vec3(.87,.97,1.05),-hue);
        vec3 axis=normalize(cross(crownRight,mat3(viewMatrix)*vec3(0.,1.,0.)));
        float facing=abs(dot(axis,viewDir));
        diffuseColor.a*=coverage*smoothstep(.12,.48,facing);
      }
      if(rimFade>0.){
        float gaps=smoothstep(.01,.21,diffuseColor.g);
        float fade=smoothstep(.02,.96,1.-rimFade+(gaps-.55)*.42);
        diffuseColor.a*=fade;
      }
      vec3 leafClump=vec3(0.,0.,.3);
      #ifdef LEAF_CLUMPS
        vec3 hull=vec3(.5,.5,1.);
        bool hasHull=false;
        leafClump.z=.41;
        // Skip the 9-tap Voronoi and 4-tap spray noise on transparent margins,
        // edge-on cards, underfoot faded cards, and crowns past 110 m.
        if(detailFade>0.&&diffuseColor.a>=alphaTest){
          hull=texture2D(crownNormal,vMapUv).rgb;
          hasHull=true;
          vec3 lobe=clump(vMapUv);
          diffuseColor.a*=1.-clumpGap(lobe,vMapUv,diffuseColor.rgb,hull.b)*detailFade;
          leafClump=mix(leafClump,lobe,detailFade);
        }
        // Hollows between lobes are shaded by the leaves around them.
        diffuseColor.rgb*=.84+.16*(1.-smoothstep(.25,.6,leafClump.z));
      #endif
      #include <alphatest_fragment>
    `).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
      vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
      vec3 branch=vec3(0.,0.,1.);
      if(detailFade>0.){
        vec3 leafN=texture2D(leafNormal,vMapUv).rgb*2.-1.;
        branch=mix(branch,leafN,detailFade);
        // The existing leaf relief encodes smooth faces and rough twig edges.
        // Reuse the sample so foliage responds to sky without another fetch.
        roughnessFactor=clamp(roughnessFactor+(.11*length(leafN.xy)-.13*max(leafN.z,0.))*detailFade,.68,.98);
      }
      #ifdef LEAF_CLUMPS
        vec3 shape=(hasHull?hull:texture2D(crownNormal,vMapUv).rgb)*2.-1.;
      #else
        vec3 shape=texture2D(crownNormal,vMapUv).rgb*2.-1.;
      #endif
      vec3 forward=normalize(cross(crownRight,up));
      // Each lobe bulges out of the crown: its sunward side brightens.
      vec2 tilt=shape.xy*.78+branch.xy*.48-leafClump.xy*.55;
      normal=normalize(up*(.94+tilt.y*.69)+crownRight*tilt.x+
        forward*dot(forward,viewDir)*(.24+.2*shape.z));
    `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      // Survey crowns only: the upper and outer leaves hide the sky from the
      // lower and inner ones, so a crown is darker below and in its core.
      // Without it the whole card takes the same ambient and reads flat.
      float leafAccess=1.;
      if(rimFade!=0.){
        float rise=smoothstep(.04,.88,canopyLevel);
        float inner=clamp(shape.z,0.,1.)*(1.-smoothstep(.2,.55,leafClump.z));
        float crownAO=(.42+.58*rise)*(1.-.32*inner);
        // The lower skirt sees cooler sky through the gaps. Keep warm
        // light on the tips and reduce transmission through the core.
        reflectedLight.indirectDiffuse*=crownAO*mix(vec3(.80,.96,1.08),vec3(1.),rise);
        reflectedLight.indirectSpecular*=crownAO;
        reflectedLight.directDiffuse*=mix(1.,crownAO,.66);
        leafAccess=mix(.43,1.,crownAO);
      }
      #if NUM_DIR_LIGHTS > 0
        vec3 sunDir=directionalLights[0].direction;
        float sunHeight=smoothstep(.0,.32,dot(up,sunDir));
        if(sunHeight>0.){
          // A leaf card represents several layers. Scatter some illumination
          // through shaded leaves, with a stronger lobe when looking into the sun.
          vec3 viewRay=-viewDir;
          float through=max(0.,dot(viewRay,sunDir));
          float warm=through*through*through*through;
          // The rim of every lobe is thin, like the rim of the crown.
          float crownEdge=clamp(max(1.-shape.z,.75*smoothstep(.3,.56,leafClump.z)),.05,1.);
          float thin=smoothstep(.025,.19,diffuseColor.g);
          // Backlit crown edges glow most: thin outer leaves pass the most sun.
          vec3 transmission=vec3(.94,1.,.56)*(.145+warm*(.24+.34*crownEdge)+.075*crownEdge);
          vec3 light=diffuseColor.rgb*transmission*thin*leafAccess;
          // The underside of a nearby canopy receives transmitted daylight
          // even where its own upper cards occlude the directional shadow map.
          float nearCrown=1.-smoothstep(7.,18.,viewDist);
          if(nearCrown>0.){
            float under=smoothstep(.09,.52,dot(viewRay,up));
            float foliage=smoothstep(.001,.022,diffuseColor.g-max(.76*diffuseColor.r,diffuseColor.b));
            float scatter=nearCrown*under*foliage*(1.-smoothstep(.10,.34,diffuseColor.g));
            light+=diffuseColor.rgb*vec3(.74,.73,.44)*scatter*(.65+.35*branch.z);
          }
          reflectedLight.indirectDiffuse+=light*directionalLights[0].color*sunHeight;
        }
      #endif
    `)
    crownLamps(s)
  }
  return m
})

// The outer shoots are inclined in every direction, including overhead.
// Shade their leafy tips from above and scatter low sunlight through them.
// Every shoot mesh is paired with two backed crown cards that already cast the
// full silhouette shadow, so omit these 72 overlapping fans from shadow passes.
export const shootLeaves=new T.MeshStandardMaterial({
  map:leafSpray(true),vertexColors:true,side:T.DoubleSide,alphaTest:.32,alphaToCoverage:true,roughness:.91
})
shootLeaves.userData.thin=true
shootLeaves.userData.noShadow=true
const bendShoots=(s:Parameters<T.Material['onBeforeCompile']>[0],detailed:boolean)=>{
  windUniforms(s)
  s.uniforms.fineRange=fineRange
  s.vertexShader='#define LEAF_SHOOT\nattribute float crownFoot,fine; uniform float windTime,fineRange; varying float coverage;\n'+fineCode+
    s.vertexShader.replace('#include <project_vertex>',dropHidden).replace(
      '#include <begin_vertex>','#include <begin_vertex>'+windCode+(detailed?'\ncoverage=fineFade();':'\ncoverage=fine>6.5?1.-fineFade():1.;'))
}
const shootShader=(detailed:boolean):T.Material['onBeforeCompile']=>s=>{
  bendShoots(s,detailed)
  s.fragmentShader='varying float coverage;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 face=cross(dFdx(vViewPosition),dFdy(vViewPosition));
    float facing=abs(dot(normalize(face),normalize(vViewPosition)));
    diffuseColor.a*=coverage*smoothstep(.08,.34,facing);
    diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.68);
  `).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
    vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
    ${detailed?`// The normals point out of the crown on both faces of a leaf.
    normal=normalize(.95*up+faceDirection*normal);`:'normal=normalize(up+.54*normal);'}
  `).replace('#include <lights_fragment_end>',`
    #if NUM_DIR_LIGHTS > 0
      vec3 sun=directionalLights[0].direction;
      float light=smoothstep(0.,.32,dot(sun,up));
      if(light>0.){
        float through=max(0.,dot(-normalize(vViewPosition),sun));
        float g2=through*through;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.95,1.,.51)*
          directionalLights[0].color*light*(.11+.58*g2*g2);
      }
    #endif
  `)
  crownLamps(s)
}
shootLeaves.onBeforeCompile=shootShader(false)
shootLeaves.customProgramCacheKey=()=>'leaf-shoot'

// Small clusters of the detailed crowns near the player, from crownDetail.ts.
export const fineLeaves=shootLeaves.clone()
fineLeaves.onBeforeCompile=shootShader(true)
fineLeaves.customProgramCacheKey=()=>'leaf-fine'
