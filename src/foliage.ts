import {windGust,windTime} from './breeze.ts'
import {leafSpray} from './leafSpray.ts'
import {bounceShader} from './bounceLight.ts'
import {crownLamps} from './lampGrid.ts'
import {device} from './deviceProfile.ts'
import {patientImage} from './retry.ts'
import {winter} from './season.ts'
import {ownSnow} from './snowCover.ts'
import {crownPixels} from './winterCrown.ts'
import {canopyCards} from './crownGeometry.ts'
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
const diffuseSrcs=[oak,linden,lindenAlt,beech,fir,chestnut,acacia,maple,elm,poplar,birch,mulberry]
const maps=[oakNormal,lindenNormal,lindenAltNormal,beechNormal,firNormal,chestnutNormal,acaciaNormal,mapleNormal,elmNormal,poplarNormal,birchNormal,mulberryNormal]

const conifer=4
// Bare crowns share the size and the slots of the leaf pictures. Their pixels
// arrive with the array below, which draws each species once.
const bareSize=device.mobile?256:512
const bareCrowns=winter?diffuseSrcs.map((_,i)=>{
  if(i===conifer)return
  const map=new T.DataTexture(new Uint8Array(bareSize*bareSize*4),bareSize,bareSize)
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.anisotropy=Math.min(4,device.anisotropy)
  map.needsUpdate=true
  return map
}):[]

// Rooted grass has no crown. Its lighting remains independent of the canopy.
export const upright:T.Material['onBeforeCompile']=s=>{
  // Grass lies under the snow.
  if(winter)s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngl_Position=vec4(2.,2.,2.,1.);')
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
// Advance once before shadow rendering. A per-material clock can move a
// branch between the sun's depth pass and the player's colour pass.
export function advanceWind(dt:number,rain:boolean){
  windTime.value+=dt*(rain?1.65:1)
  const t=windTime.value
  const goal=(rain?1:.68)*(.68+.21*Math.sin(.73*t)+.11*Math.sin(1.83*t))
  windGust.value+=(goal-windGust.value)*Math.min(1,dt*2)
}
const foliageParams=new URLSearchParams(globalThis.location?.search)
const still=foliageParams.has('reference')
const eagerLeafPack=still||foliageParams.has('qa')
// No two neighbours stand alike: each crown leans its own way, most at the top.
const crownLean=(foot:string,pos:string)=>`
  if(${foot}!=0.){
    float leanTo=dot(instanceMatrix[3].xz,vec2(1.731,2.377)),leanLift=clamp(${pos}.y+.5,0.,1.);
    vec3 lean=vec3(cos(leanTo),0.,sin(leanTo))*(.025+.045*fract(leanTo*3.17))*length(instanceMatrix[1].xyz)*leanLift*leanLift;
    transformed+=vec3(dot(lean,instanceMatrix[0].xyz)/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),0.,dot(lean,instanceMatrix[2].xyz)/dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
  }`
const windSway=(foot:string,pos:string)=>crownLean(foot,pos)+(still?'':`
  if(${foot}!=0.){
    vec3 c0=instanceMatrix[0].xyz,c1=instanceMatrix[1].xyz,c2=instanceMatrix[2].xyz;
    float phase=dot(instanceMatrix[3].xz,vec2(.071,.053));
    float lift=clamp(${pos}.y+.5,0.,1.);
    float gust=.6*sin(windTime*.83+phase)+.4*sin(windTime*2.1+phase*1.7);
    float flutter=sin(windTime*3.7+phase*2.3+${pos}.x*5.+${pos}.z*7.);
    vec3 drift=(vec3(.8,0.,.6)*gust+vec3(-.6,.25,.8)*.35*flutter)*.021*length(c1)*lift*lift;
    #ifdef LEAF_SHOOT
      float rustle=sin(windTime*6.8+phase+dot(${pos}.xz,vec2(18.,23.)));
      drift+=vec3(.55*flutter,rustle,.48*rustle)*.011*length(c1)*uv.y*uv.y;
    #endif
    // Back to card space: instance columns are orthogonal (rotation x scale).
    transformed+=vec3(dot(drift,c0)/dot(c0,c0),dot(drift,c1)/dot(c1,c1),dot(drift,c2)/dot(c2,c2));
  }`)
const windCode=windSway('crownFoot','position')
const unifiedWindCode=windSway('cardFoot','cardPos')
const windUniforms=(s:{uniforms:Record<string,T.IUniform>})=>{s.uniforms.windTime=windTime}
// Metres to the edge of the detailed crowns, zero where they are off. The
// plain and the detailed crown of one tree cross over the last half.
export const fineRange={value:0},fineStrength={value:1}
const fineCode=`
  uniform float fineStrength;
  float fineFade(){
    vec3 toEye=cameraPosition-(modelMatrix*instanceMatrix[3]).xyz;
    toEye.y=max(0.,abs(toEye.y)-length(instanceMatrix[1].xyz)*.55);
    return fineRange>0.?fineStrength*(1.-smoothstep(fineRange*.5,fineRange,length(toEye))):0.;
  }
`
// Alpha testing a scaled opacity drops all opaque leaves at the same distance.
// Split pixels between the two meshes after testing the leaf texture itself.
// The stable screen pattern matches far traffic and needs no blending or sorting.
const crownTransition=(detailed=false)=>`#include <alphatest_fragment>
  if(coverage<1.){
    float leafNoise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(${detailed?'leafNoise>=coverage':'leafNoise<1.-coverage'})discard;
  }`
// A crown with no coverage left collapses, so its leaves cost no pixels.
const dropHidden=`#include <project_vertex>
  if(coverage<=0.)gl_Position=vec4(0.,0.,-2.,1.);`
// Same gaps for the sun's shadow map. Default depth material would cast
// the solid card outline.
const shadows=new WeakMap<T.Material,T.Material>()
export const leafShadow=(m:T.Material)=>shadows.get(m)

// The baked maps are a dusty olive, and the warm sun pushed that on to mustard:
// sunlit crowns measured a hue of 51 to 60 degrees, where summer leaves sit
// near 80 to 95. Take the red out here, so every leaf material agrees and the
// sun can keep its colour. Amber evenings still come from the light.
const summerLeaf=winter?'':'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.9)*vec3(.6,.85,.82);'
// The palest texels are washed-out highlights of the source pictures. In low sun
// they turned crown tops cream, so hold them to a sunlit olive.
const paleLeaf=winter?'':'{float pale=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));diffuseColor.rgb=mix(diffuseColor.rgb,pale*vec3(.98,1.04,.42),.75*smoothstep(.06,.2,pale))/(1.+2.4*pale);}'
// One tone per tree, from its place: `hue` runs from cool -1 to dusty 1. Cards
// and shoots of a tree share it. In August a chestnut browned by leaf miner
// stands next to a fresh one, so the range is wide.
const crownTone=winter?'vec3(1.+.12*hue)':'(hue>0.?mix(vec3(1.),vec3(1.11,1.02,.8),hue):mix(vec3(1.),vec3(.88,.99,.98),-hue))'
// Light passing through a leaf comes out green, not yellow.
// A card represents many leaves. Approximate their optical thickness from
// crown depth and pigment, with more red reaching the thin sun-facing rim.
const leafTransmission=winter?'vec3 transmission=vec3(0.);':`
  float back=smoothstep(-.25,.8,-dot(normal,sunDir));
  float thickness=(1.-crownEdge)*.68+.32*(1.-thin);
  vec3 filterColor=mix(vec3(.76,.94,.34),vec3(.38,.76,.21),thickness);
  float broad=.12+.10*back+.06*crownEdge;
  float forwardLight=warm*(.21+.38*crownEdge)*(.68+.55*back);
  vec3 transmission=filterColor*(broad+forwardLight);`
// Mips average a twig with the sky beside it and drop it under the alpha test.
// Raise the coverage with the level, so a far crown thins out and never vanishes.
const twigCover=(uv:string)=>winter?`
    {vec2 texel=max(abs(dFdx(${uv})),abs(dFdy(${uv})))*${bareSize}.;
    // Fully compensating the mip average fills every gap between twigs.
    // Ease into a bounded gain and recover contrast in the remaining wood.
    float mip=max(0.,log2(max(texel.x,texel.y)));
    float farTwig=smoothstep(1.3,4.6,mip);
    diffuseColor.a*=1.+min(2.1,.85*mip)-1.76*farTwig;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.55,.61)+.68*smoothstep(.24,.67,diffuseColor.g),farTwig);}`:''
// Needles stay. Snow lies on them in clumps, more towards the top.
const snowyFir=(uv:string)=>winter?`{
      float load=clumpHash(floor(${uv}*vec2(46.,70.))).x*.5+clumpHash(floor(${uv}*vec2(19.,31.))).x*.5;
      float lit=dot(diffuseColor.rgb,vec3(.3,.6,.1));
      diffuseColor.rgb=mix(diffuseColor.rgb*.75,vec3(.72,.765,.84),smoothstep(.42,.72,load+3.*lit-.05));
    }`:''

// The outline of a crown, for the shoots and for the detailed leaves, so that a
// tree keeps its shape on the way to the player. The instance names its species
// and stem clearance in the unused difference between its two widths.
// Per species: width at the foot, width at the top, how uneven, how open.
const crownShape=`
  const vec4 habit[12]=vec4[12](
    vec4(1.05,.9,.8,.14),vec4(1.14,.8,.8,.12),vec4(1.16,.82,.8,.12),vec4(1.1,.8,.8,.14),
    vec4(1.),vec4(1.16,.88,.9,.14),vec4(.86,1.08,1.5,.36),vec4(1.06,.84,1.,.22),
    vec4(.92,1.04,1.3,.28),vec4(1.08,.68,.5,.1),vec4(.98,.62,1.1,.32),vec4(1.1,.9,1.1,.2));
  vec4 crownHabit;
  int crownKind;
  float crownClear,crownOwn;
  void readCrown(){
    float code=floor((length(instanceMatrix[2].xyz)/length(instanceMatrix[0].xyz)-1.)*2000.+.5);
    crownKind=code<.5?1:int(mod(code-1.,16.));
    crownHabit=habit[crownKind];
    crownClear=code<.5?-1.:floor((code-1.)/16.)*.5;
    crownOwn=dot(instanceMatrix[3].xz,vec2(.73,.41));
  }
  vec3 shapeCrown(vec3 p,float foot,float hang){
    float v=clamp((p.y+.34)/.86,0.,1.),b=atan(p.z,p.x+1e-5),uneven=crownHabit.z;
    float lobe=1.+uneven*(.11*sin(b*2.+v*4.+crownOwn)+.09*sin(b*3.-v*9.+crownOwn*2.3)+.07*sin(b*5.+v*13.+crownOwn*1.7));
    p.xz*=lobe*mix(crownHabit.x,crownHabit.y,smoothstep(0.,1.,v));
    // One side of the top is lower than the other.
    p.y-=uneven*.13*v*v*(.5+.5*sin(b+crownOwn*3.1));
    // Pruned street crowns start just above heads, higher where buses pass.
    if(crownClear>=0.&&p.y<.15){
      // The hem is wavy, or the leaves would end in one level sheet.
      float hem=.5+.25*sin(b*3.+crownOwn*1.3)+.25*sin(b*7.+crownOwn*4.1);
      // Farther out it rises: buses pass under the rim.
      float limit=2.2+.8*hem+1.1*smoothstep(1.5,3.4,length(p.xz)*length(instanceMatrix[0].xyz))-crownClear;
      float bottom=min(-.48+max(.03,limit/length(instanceMatrix[1].xyz)),-.24)+hang;
      p.y=max(bottom-.02,.15-(.15-p.y)*(.15-bottom)/(.15-foot));
    }
    return p;
  }
`

// One tree is drawn with crossed cards, fans of shoots or, close by, fine
// clusters. Light them all as one round body, so that no layer stands out
// pale against another and no plane shows its own flat side.
//
// The crossed cards also threw hard shadows on each other: half a crown went
// black along a straight line. Look the sun up where its ray enters the
// crown instead. Walls and neighbouring trees still shade it, and its own far
// side turns away from the sun through the normal. The offset is linear in the
// position, so it interpolates exactly, and it costs no extra shadow sample.
const bodyVertex=(half:string,middle:string)=>`
  vec3 bodySize=${half}*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[0].xyz));
  vec3 bodyAt=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz-(modelMatrix*instanceMatrix*vec4(0.,${middle},0.,1.)).xyz;
  crownBody=mat3(viewMatrix)*(bodyAt/bodySize);
  #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
    mat4 sunMatrix=directionalShadowMatrix[0];
    vec3 toSun=-normalize(vec3(sunMatrix[0][2],sunMatrix[1][2],sunMatrix[2][2]));
    worldPosition.xyz+=toSun*(length(bodySize*toSun)+.4-dot(bodyAt,toSun));
  #endif
  #include <shadowmap_vertex>`
// The visible surface of that body, on the viewer's side. Needs viewDir.
const bodyNormal=`
  float bodyDepth=dot(crownBody,viewDir);
  vec3 bodyN=normalize(crownBody+viewDir*(.85*(sqrt(max(0.,bodyDepth*bodyDepth+1.-dot(crownBody,crownBody)))-bodyDepth)));`
// Single leaves catch the sun while the gaps between them stay dark. The
// texture knows which is which, so let it steer the sunlight as well.
// A clump of leaves faces every way, so it has no common sheen: a low sun used
// to turn whole patches of a crown beige.
const leafSpeckle=winter?'reflectedLight.directSpecular*=.22;':'reflectedLight.directSpecular*=.22;reflectedLight.directDiffuse*=mix(.62,1.55,smoothstep(.024,.24,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))));'

// Order matches Species in treeSurvey.ts and canopyCards.
export const leaves=diffuseSrcs.map((src,i)=>{
  const m=ownSnow(new T.MeshStandardMaterial({map:bareCrowns[i]??texture(src),side:T.DoubleSide,alphaTest:.28,alphaToCoverage:true,roughness:.86}))
  const detail=texture(maps[i],false)
  // Lobes split the even leaf mass of the Streets GL broadleaf maps. The
  // baked local crowns already carry their own limbs, gaps and inner shade,
  // and conifers keep their layered card. The Streets GL maps are also
  // greener than the dusty olive of the baked crowns: drop a quarter of
  // their saturation.
  const lobed=!winter&&i<4,dusty=!winter&&i<5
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
    s.uniforms.fineRange=fineRange;s.uniforms.fineStrength=fineStrength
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
      ${i===conifer?'':twigCover('vMapUv')}
      ${dusty?'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.75)*vec3(1.02,1.,.9);':''}
      ${summerLeaf}
      // The street crowns carry the same August correction, see unifiedLeaves.
      ${i===4?winter?'diffuseColor.rgb=mix(diffuseColor.rgb*.7,vec3(.72,.765,.84),smoothstep(.02,.16,dot(diffuseColor.rgb,vec3(.3,.6,.1))));':'':winter?'':'diffuseColor.rgb*=vec3(1.46,1.18,1.33);'+paleLeaf}
      // Only the survey hull supplies crownFoot. Plain branch and shrub
      // quads get the WebGL default zero and retain their authored edges.
      // The other two crossed planes retain the silhouette when viewed
      // edge-on. Suppress the paper-thin bright stripe at the summit.
      if(rimFade!=0.){
        // Street trees of one row differ in hue, not only in brightness:
        // dusty olive crowns beside cooler deep green ones.
        float hue=crownHue*2.-1.;
        diffuseColor.rgb*=${crownTone};
        vec3 axis=normalize(cross(crownRight,mat3(viewMatrix)*vec3(0.,1.,0.)));
        float facing=abs(dot(axis,viewDir));
        diffuseColor.a*=smoothstep(.12,.48,facing);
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
      ${crownTransition()}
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
        reflectedLight.directSpecular*=.22;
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
          ${leafTransmission}
          vec3 light=diffuseColor.rgb*transmission*thin*leafAccess;
          // The underside of a nearby canopy receives transmitted daylight
          // even where its own upper cards occlude the directional shadow map.
          float nearCrown=1.-smoothstep(7.,18.,viewDist);
          if(nearCrown>0.){
            float under=smoothstep(.09,.52,dot(viewRay,up));
            float foliage=smoothstep(.001,.022,diffuseColor.g-max(.76*diffuseColor.r,diffuseColor.b));
            float scatter=nearCrown*under*foliage*(1.-smoothstep(.10,.34,diffuseColor.g));
            light+=diffuseColor.rgb*vec3(.55,.73,.32)*scatter*(.65+.35*branch.z);
          }
          reflectedLight.indirectDiffuse+=light*directionalLights[0].color*sunHeight;
        }
      #endif
    `)
    crownLamps(s)
    bounceShader(s,'leaf')
  }
  return m
})

// The outer shoots are inclined in every direction, including overhead.
// Shade their leafy tips from above and scatter low sunlight through them.
// Every shoot mesh is paired with two backed crown cards that already cast the
// full silhouette shadow, so omit these 72 overlapping fans from shadow passes.
export const shootLeaves=ownSnow(new T.MeshStandardMaterial({
  map:leafSpray(true),vertexColors:true,side:T.DoubleSide,alphaTest:.32,alphaToCoverage:true,roughness:.91
}))
shootLeaves.userData.thin=true
shootLeaves.userData.noShadow=true
// Turns each fan to the eye, tip outward, and moves it a little per tree, so a
// row of trees shares one geometry but no outline. The direction depends on
// where the eye is, not on where it looks: turning the head moves nothing.
const facePuff=`
  float shootLight=1.;
  if(puff.w>6.5){
    vec3 s0=instanceMatrix[0].xyz,s1=instanceMatrix[1].xyz,s2=instanceMatrix[2].xyz;
    float limb=floor(puff.w-7.),size=fract(puff.w);
    readCrown();
    vec3 roll=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233))+puff.xyz*vec3(91.7,57.3,73.1)+puff.yzx*39.7)*43758.5453)-.5;
    vec3 bough=fract(sin(dot(instanceMatrix[3].xz,vec2(4.898,7.23))+limb*vec3(12.71,31.17,7.43))*4375.85);
    // The shoots of a limb gather round it, and no two limbs are equally long.
    // Between them the sky and the limbs show.
    vec2 along=vec2(sin(limb*2.39996),cos(limb*2.39996));
    vec3 at=puff.xyz;
    at.xz=mix(at.xz,along*dot(at.xz,along),.4)*(1.+crownHabit.z*(.46*bough.x-.25));
    at.y+=crownHabit.z*.1*(bough.y-.5);
    size*=.94-.24*crownHabit.z*(1.-.8*bough.x);
    at=shapeCrown(at,-.17,.42*size*length(s0)/length(s1))+roll*vec3(.06,.05,.06);
    vec3 toEye=normalize(cameraPosition-(modelMatrix*instanceMatrix*vec4(at,1.)).xyz);
    vec3 across=normalize(cross(vec3(0.,1.,.001),toEye)),rise=cross(toEye,across);
    vec3 outward=normalize((mat3(modelMatrix)*mat3(instanceMatrix))*(at-vec3(0.,-.05,0.)));
    vec2 tip=normalize(vec2(dot(outward,across),dot(outward,rise)+.45)+roll.zy*.6);
    // Every tree lacks a few of its shoots, each tree others: sky shows there.
    float grown=step(crownHabit.w*(.7+.6*smoothstep(-.1,.35,at.y))-.42,roll.x)*step(crownHabit.w*.7,bough.z)*(1.+.9*roll.y);
    vec2 leafAt=(uv-vec2(.5,.52))*size*length(s0)*grown;
    vec3 off=across*(leafAt.x*tip.y+leafAt.y*tip.x)+rise*(leafAt.y*tip.y-leafAt.x*tip.x);
    // Each shoot hides the one below it, and no two catch the same light.
    shootLight=1.+.55*roll.z+.34*(leafAt.y*tip.y-leafAt.x*tip.x)/(size*length(s0));
    transformed=at+vec3(dot(off,s0)/dot(s0,s0),dot(off,s1)/dot(s1,s1),dot(off,s2)/dot(s2,s2));
  }`
const fineShape=`
  readCrown();
  bool missing=fract(-crownFoot*7.31+crownOwn*3.7)<crownHabit.w*.6;
  transformed=shapeCrown(transformed,crownKind==9?-.24:-.32,0.);`
// Bark for the limbs and twigs of such a crown: they follow the same outline,
// or leaves would float off their twigs. A twig without leaves goes with them.
export function shapedLimbs(bark:T.MeshStandardMaterial){
  const m=bark.clone()
  m.customProgramCacheKey=()=>'bark-crown'
  m.onBeforeCompile=(s,renderer)=>{
    bark.onBeforeCompile(s,renderer)
    s.uniforms.fineRange=fineRange;s.uniforms.fineStrength=fineStrength
    s.vertexShader='attribute float crownFoot; uniform float fineRange;\n'+fineCode+crownShape+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>'+fineShape+crownLean('1.','position'))
      .replace('#include <project_vertex>',`#include <project_vertex>
      if(crownFoot<-.5&&(missing||fract(-crownFoot*19.17)>fineFade()))gl_Position=vec4(0.,0.,-2.,1.);`)
  }
  return m
}
const bendShoots=(s:Parameters<T.Material['onBeforeCompile']>[0],detailed:boolean)=>{
  windUniforms(s)
  s.uniforms.fineRange=fineRange;s.uniforms.fineStrength=fineStrength
  if(!detailed)s.uniforms.leafArrival={value:1}
  s.vertexShader='#define LEAF_SHOOT\n'+(detailed?'':'attribute vec4 puff; uniform float leafArrival;')+'attribute float crownFoot,fine; uniform float windTime,fineRange; varying float coverage; varying vec3 crownBody;\n'+fineCode+crownShape+
    s.vertexShader.replace('#include <project_vertex>',dropHidden).replace(
      '#include <begin_vertex>','#include <begin_vertex>'+(detailed?fineShape:facePuff+'\nvColor.rgb*=shootLight;')+windCode+(detailed?'\ncoverage=missing?0.:fineFade();':
      '\nfloat shootDist=length(cameraPosition-(modelMatrix*instanceMatrix[3]).xyz);\ncoverage=leafArrival*(fine>6.5?1.-fineFade():1.)*(1.-smoothstep(85.,120.,shootDist));')).replace(
      '#include <shadowmap_vertex>',bodyVertex('vec3(.45,.42,.45)','.1')).replace(
      '#include <color_vertex>',`#include <color_vertex>
      float hue=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453)*2.-1.;
      vColor.rgb*=${crownTone};`)
}
const shootShader=(detailed:boolean):T.Material['onBeforeCompile']=>s=>{
  bendShoots(s,detailed)
  s.fragmentShader='varying float coverage; varying vec3 crownBody;\n'+s.fragmentShader.replace(
    '#include <alphatest_fragment>',crownTransition(detailed)).replace('#include <map_fragment>',`#include <map_fragment>
    vec3 face=cross(dFdx(vViewPosition),dFdy(vViewPosition));
    float facing=abs(dot(normalize(face),normalize(vViewPosition)));
    diffuseColor.a*=smoothstep(.16,.46,facing);
    diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.68);
    ${summerLeaf}
    // Measured against August 2016 street photographs, where the same road is as
    // light as here: crowns were eleven L* too dark and four a* too green.
    ${winter?'':'diffuseColor.rgb*=vec3(1.98,1.52,1.85);'}
  `).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
    vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
    vec3 viewDir=normalize(vViewPosition);${bodyNormal}
    ${detailed?`// The normals point out of the crown on both faces of a leaf.
    normal=normalize(bodyN+.3*up+.35*faceDirection*normal);`:'normal=normalize(bodyN+.3*up+.35*normal);'}
  `).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    ${leafSpeckle}
    reflectedLight.indirectDiffuse*=${winter?'1.1':'1.8'};
    #if NUM_DIR_LIGHTS > 0
      vec3 sun=directionalLights[0].direction;
      float light=smoothstep(0.,.32,dot(sun,up));
      if(light>0.){
        float through=max(0.,dot(-normalize(vViewPosition),sun));
        vec3 sunDir=sun;
        float warm=through*through*through*through;
        float thin=smoothstep(.025,.19,diffuseColor.g);
        float crownEdge=1.-abs(dot(bodyN,viewDir));
        ${leafTransmission}
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*transmission*
          directionalLights[0].color*light*mix(.55,1.,thin);
      }
    #endif
  `)
  crownLamps(s)
  bounceShader(s,'leaf')
}
shootLeaves.onBeforeCompile=shootShader(false)
shootLeaves.customProgramCacheKey=()=>'leaf-shoot'

// Keep the same program and textures while one incoming page fills in.
export function arrivingLeaves(source:T.MeshStandardMaterial,arrival:T.IUniform<number>){
  const m=ownSnow(source.clone())
  m.customProgramCacheKey=source.customProgramCacheKey
  m.onBeforeCompile=(shader,renderer)=>{
    source.onBeforeCompile(shader,renderer)
    shader.uniforms.leafArrival=arrival
  }
  return m
}

// Small clusters of the detailed crowns near the player, from crownDetail.ts.
export const fineLeaves=shootLeaves.clone()
fineLeaves.onBeforeCompile=shootShader(true)
fineLeaves.customProgramCacheKey=()=>'leaf-fine'

// Encode species 0..11 in the flat card's unused Z scale (1.01..1.12) so
// PageBatches and MapTrees preserve per-instance species across merges without
// copying custom attributes. Callers with an explicit aSpecies attribute keep
// sz=1 and fall back to aSpecies in the vertex shader.
export const encodeSpecies=(species:number)=>1+(species+1)*.01

// Pack the 12 species diffuse or normal maps (all 512x512 RGBA) into one WebGL2
// DataArrayTexture. Starts as a tiny transparent placeholder so draws before
// decode never produce WebGL warnings or solid quads, then swaps atomically.
const yieldLeafSlice=()=>new Promise<void>(resolve=>setTimeout(resolve,0))
function leafArrayStack(paths:readonly string[],srgb:boolean,defer=false){
  const size=device.mobile?256:512,depth=paths.length
  const init=new Uint8Array(4*depth)
  // Neutral tangent-space flat normal (0, 0, 1) so normal-map reads stay smooth
  // if foliage draws on mobile before the background normal decode completes.
  if(!srgb){
    for(let i=0;i<depth;i++){
      const o=i*4
      init[o]=128;init[o+1]=128;init[o+2]=255;init[o+3]=255
    }
  }
  const placeholder=new T.DataArrayTexture(init,1,1,depth)
  placeholder.minFilter=T.LinearFilter
  placeholder.magFilter=T.LinearFilter
  placeholder.wrapS=placeholder.wrapT=T.RepeatWrapping
  if(srgb)placeholder.colorSpace=T.SRGBColorSpace
  placeholder.needsUpdate=true
  let started=false
  const start=()=>{
    if(started||typeof Image==='undefined'||typeof document==='undefined')return Promise.resolve()
    started=true
    const stride=size*size*4,pixels=new Uint8Array(stride*depth)
    const bare=srgb&&winter
    const decoded=paths.map((src,i)=>{
      if(bare&&i!==conifer)return
      const task=patientImage(src)
      void task.catch(()=>{})
      return task
    })
    return (async()=>{
      // Reuse one software-backed canvas and yield every 2 layers on normal boot
      // to avoid a multi-hundred-ms main-thread readback stall on mobile.
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=size
      const ctx=canvas.getContext('2d',{willReadFrequently:true})!
      // WebGL2 DataArrayTexture has flipY=false; flip vertically to match TextureLoader UVs.
      ctx.translate(0,size);ctx.scale(1,-1)
      let bareCanvas:HTMLCanvasElement|undefined
      try{
        for(let i=0;i<depth;i++){
          const crown=bare?bareCrowns[i]:undefined
          if(crown){
            const drawn=crownPixels(i,size,bareCanvas??=document.createElement('canvas'))
            pixels.set(drawn,i*stride)
            ;(crown.image.data as Uint8Array).set(drawn)
            crown.needsUpdate=true
            if(!eagerLeafPack)await yieldLeafSlice()
            continue
          }
          const img=(await decoded[i])!
          ctx.clearRect(0,0,size,size)
          ctx.drawImage(img,0,0,size,size)
          pixels.set(ctx.getImageData(0,0,size,size).data,i*stride)
          if(!eagerLeafPack&&i%2===1&&i+1<depth)await yieldLeafSlice()
        }
      }finally{
        canvas.width=canvas.height=0
      }
      const map=new T.DataArrayTexture(pixels,size,size,depth)
      map.wrapS=map.wrapT=T.RepeatWrapping
      map.minFilter=T.LinearMipmapLinearFilter
      map.magFilter=T.LinearFilter
      map.generateMipmaps=true
      map.anisotropy=Math.min(4,device.anisotropy)
      if(srgb)map.colorSpace=T.SRGBColorSpace
      map.onUpdate=()=>{map.image.data=null;map.onUpdate=null}
      map.needsUpdate=true
      uniform.value=map
      placeholder.dispose()
    })().catch(err=>{
      console.warn('Leaf array texture decode failed',err)
    })
  }
  const uniform:{value:T.DataArrayTexture;ready:Promise<void>;start:()=>void}={value:placeholder,ready:Promise.resolve(),start:()=>{void start()}}
  if(!defer)uniform.ready=start()
  return uniform
}

const deferMobileNormals=device.mobile&&!eagerLeafPack
const leafDiffuseArray=leafArrayStack(diffuseSrcs,true)
const leafNormalArray=leafArrayStack(maps,false,deferMobileNormals)
// Defer mobile normal-map decode/readback until after boot reveal so boot
// avoids decoding and canvas-packing 12 normal maps alongside first frame.
export function startLeafNormals(){leafNormalArray.start()}
export const leafArraysReady=(deferMobileNormals
  ?leafDiffuseArray.ready
  :Promise.all([leafDiffuseArray.ready,leafNormalArray.ready])).then(()=>{})

// 12 species x 4 silhouette rows = 48 vec4(leftX, rightX, y, v), copied from
// canopyCards so unified cards match each species' exact inscribed geometry.
const crownBands:T.Vector4[]=[]
for(const g of canopyCards){
  const p=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let r=0;r<4;r++){
    const i=r*2
    crownBands.push(new T.Vector4(p.getX(i),p.getX(i+1),p.getY(i),uv.getY(i)))
  }
}
const crownBandsUniform={value:crownBands}

function unifiedCard(backed:boolean){
  const g=new T.PlaneGeometry(1,1,1,3)
  const p=g.getAttribute('position')
  const vert=new Float32Array(p.count*2)
  for(let row=0;row<4;row++){
    const y=row===3?-.36:.52-(row/3)*.88
    const i=row*2
    p.setXY(i,-.5,y);p.setXY(i+1,.5,y)
    vert[i*2]=row;vert[i*2+1]=0
    vert[(i+1)*2]=row;vert[(i+1)*2+1]=1
  }
  g.setAttribute('cardVert',new T.Float32BufferAttribute(vert,2))
  g.setAttribute('backed',new T.Float32BufferAttribute(new Float32Array(p.count).fill(backed?1:0),1))
  // Mark sway on the geometry so shadowCache.ts refreshes unified crown depth on wind updates.
  g.userData.sway=true
  g.name='survey-crown'
  return g
}

export const unifiedCanopyCard=unifiedCard(false)
export const unifiedBackedCard=unifiedCard(true)

const unifiedVertDecode=`
  float zScale=length(instanceMatrix[2].xyz);
  vSpecies=zScale>1.005?clamp(floor((zScale-1.)*100.-.5),0.,11.):aSpecies;
  int sIdx=int(vSpecies+.5);
  vec4 band=crownBands[sIdx*4+int(cardVert.x+.5)];
  float yBot=crownBands[sIdx*4+3].z;
  vec3 cardPos=vec3(cardVert.y>.5?band.y:band.x,band.z,0.);
  vLeafUv=vec2(.5+cardPos.x,band.w);
  // Trees of one species share a picture. Half of them show its mirror image,
  // and every tree draws in its sides at other heights.
  float cardOwn=dot(instanceMatrix[3].xz,vec2(.73,.41));
  float cardFlip=fract(cardOwn*5.3)<.5?-1.:1.;
  cardPos.x*=cardFlip*(.95+.13*sin(cardOwn*2.9+cardVert.x*2.3+cardVert.y*3.7));
  transformed=cardPos;
  float cardFoot=1.-(cardPos.y-yBot)/.064;`

// Unified 12-species canopy material and shadow depth material backed by
// DataArrayTextures, collapsing up to 12 per-species instanced draws into 1.
export const unifiedLeaves=ownSnow(new T.MeshStandardMaterial({
  side:T.DoubleSide,alphaTest:.28,alphaToCoverage:true,roughness:.86
}))
const unifiedDepth=new T.MeshDepthMaterial({alphaTest:.5,side:T.DoubleSide})
unifiedDepth.onBeforeCompile=s=>{
  windUniforms(s)
  s.uniforms.crownBands=crownBandsUniform
  s.uniforms.leafDiffuseArray=leafDiffuseArray
  s.vertexShader=`attribute vec2 cardVert; attribute float aSpecies;
    uniform vec4 crownBands[48]; uniform float windTime;
    varying vec2 vLeafUv; varying float vSpecies;\n`+s.vertexShader.replace(
    '#include <begin_vertex>',`#include <begin_vertex>${unifiedVertDecode}${unifiedWindCode}`)
  s.fragmentShader=`uniform highp sampler2DArray leafDiffuseArray;
    varying vec2 vLeafUv; varying float vSpecies;\n`+s.fragmentShader.replace(
    '#include <map_fragment>',`#include <map_fragment>
    diffuseColor*=texture(leafDiffuseArray,vec3(vLeafUv,floor(vSpecies+.5)));`)
}
unifiedDepth.customProgramCacheKey=()=>'leaf-depth-unified'
unifiedDepth.userData.sway=true
shadows.set(unifiedLeaves,unifiedDepth)

unifiedLeaves.customProgramCacheKey=()=>'leaf-unified'
unifiedLeaves.onBeforeCompile=s=>{
  s.uniforms.leafArrival={value:1}
  s.uniforms.crownNormal={value:volume}
  s.uniforms.leafDiffuseArray=leafDiffuseArray
  s.uniforms.leafNormalArray=leafNormalArray
  s.uniforms.crownBands=crownBandsUniform
  windUniforms(s)
  s.uniforms.fineRange=fineRange;s.uniforms.fineStrength=fineStrength
  s.vertexShader=`attribute vec2 cardVert; attribute float backed,aSpecies;
    uniform vec4 crownBands[48]; uniform float windTime,fineRange,leafArrival;
    varying vec2 vLeafUv; varying float vSpecies,rimFade,crownHue,coverage,canopyLevel,clumpSeed;
    varying vec3 crownRight,crownBody;`+fineCode+s.vertexShader.replace('#include <project_vertex>',dropHidden).replace(
    '#include <begin_vertex>',`#include <begin_vertex>${unifiedVertDecode}
    float cardRise=(cardPos.y-yBot)/(.52-yBot);
    float cardFine=backed>.5&&sIdx!=4?7.:0.;
    rimFade=cardFoot;canopyLevel=cardRise;${unifiedWindCode}
    vec3 axisToEye=cameraPosition-(modelMatrix*instanceMatrix[3]).xyz;
    float radius=clamp(length(instanceMatrix[1].xyz)*.55,2.8,12.);
    axisToEye.y=max(0.,axisToEye.y-radius);
    coverage=backed>.5?smoothstep(.82,1.7,length(axisToEye)/radius):1.;
    if(cardFine>6.5)coverage=min(coverage,1.-fineFade());
    coverage*=leafArrival;
    crownHue=.5;
    #ifdef USE_INSTANCING
      crownHue=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);
    #endif
    crownRight=cardFlip*normalize(mat3(modelViewMatrix)*instanceMatrix[0].xyz);${clumpSeedCode}`).replace(
    '#include <shadowmap_vertex>',bodyVertex('vec3(max(-crownBands[sIdx*4+1].x,crownBands[sIdx*4+1].y),.5*(.52-yBot),max(-crownBands[sIdx*4+1].x,crownBands[sIdx*4+1].y))','.5*(.52+yBot)'))
  s.fragmentShader=`uniform sampler2D crownNormal;
    uniform highp sampler2DArray leafDiffuseArray;
    uniform highp sampler2DArray leafNormalArray;
    varying vec2 vLeafUv;
    varying vec3 crownRight,crownBody;
    varying float vSpecies,rimFade,crownHue,coverage,canopyLevel;
    ${clumpCode}
  `+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    float speciesLayer=floor(vSpecies+.5);
    // Averaged mips turn leaves into paste. Half a level sharper keeps the
    // speckle, and alpha to coverage keeps it calm.
    diffuseColor*=texture(leafDiffuseArray,vec3(vLeafUv,speciesLayer),${winter?'-.98':'-.6'});
  `).replace('#include <alphatest_fragment>',`
    float viewDist=length(vViewPosition);
    vec3 viewDir=vViewPosition/max(viewDist,1e-4);
    // Gate clump Voronoi, spray noise, and leaf normal-map relief together
    // from 45 m to 110 m so distant crowns skip multi-tap loops and fetches.
    float detailFade=1.-smoothstep(45.,110.,viewDist);
    ${winter?`if(speciesLayer==4.)${snowyFir('vLeafUv')}else${twigCover('vLeafUv')}`:`
    // The Streets GL photographs are twice as pale as the baked crowns: meet halfway.
    if(speciesLayer<4.5)diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.75)*vec3(1.02,1.,.9)*(speciesLayer<3.5?.62:1.);
    else diffuseColor.rgb*=1.3;
    ${summerLeaf}
    // The shoots of the same tree carry the same correction.
    if(speciesLayer!=4.){
      diffuseColor.rgb*=vec3(1.68,1.27,1.52);
      ${paleLeaf}
    }else diffuseColor.rgb*=vec3(1.17,1.,1.12);`}
    if(rimFade!=0.){
      float hue=crownHue*2.-1.;
      diffuseColor.rgb*=${crownTone};
      vec3 axis=normalize(cross(crownRight,mat3(viewMatrix)*vec3(0.,1.,0.)));
      float facing=abs(dot(axis,viewDir));
      // A card seen at a slant smears its leaves into streaks. The other of
      // the crossed pair faces the eye then, so drop this one early.
      diffuseColor.a*=smoothstep(.28,.6,facing);
    }
    if(rimFade>0.){
      float gaps=smoothstep(.01,.21,diffuseColor.g);
      float fade=smoothstep(.02,.96,1.-rimFade+(gaps-.55)*.42);
      diffuseColor.a*=fade;
    }
    vec3 leafClump=vec3(0.,0.,.3);
    vec3 hull=vec3(.5,.5,1.);
    bool hasHull=false;
    if(${winter?'false':'speciesLayer<3.5'}){
      leafClump.z=.41;
      if(detailFade>0.&&diffuseColor.a>=alphaTest){
        hull=texture2D(crownNormal,vLeafUv).rgb;
        hasHull=true;
        vec3 lobe=clump(vLeafUv);
        diffuseColor.a*=1.-clumpGap(lobe,vLeafUv,diffuseColor.rgb,hull.b)*detailFade;
        leafClump=mix(leafClump,lobe,detailFade);
      }
      diffuseColor.rgb*=.84+.16*(1.-smoothstep(.25,.6,leafClump.z));
    }
    ${crownTransition()}
  `).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
    vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
    vec3 branch=vec3(0.,0.,1.);
    if(detailFade>0.){
      vec3 leafN=texture(leafNormalArray,vec3(vLeafUv,speciesLayer)).rgb*2.-1.;
      branch=mix(branch,leafN,detailFade);
      roughnessFactor=clamp(roughnessFactor+(.11*length(leafN.xy)-.13*max(leafN.z,0.))*detailFade,.68,.98);
    }
    vec3 shape=(hasHull?hull:texture2D(crownNormal,vLeafUv).rgb)*2.-1.;
${bodyNormal}
    vec2 relief=branch.xy*.6-leafClump.xy*.5;
    normal=normalize(bodyN+up*(.3+relief.y)+crownRight*relief.x);
  `).replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    float leafAccess=1.;
    if(rimFade!=0.){
      float rise=smoothstep(.04,.88,canopyLevel);
      float inner=clamp(shape.z,0.,1.)*(1.-smoothstep(.2,.55,leafClump.z));
      float crownAO=(.42+.58*rise)*(1.-.32*inner);
      // Leaves pass light on to each other, so the shaded side of a real crown
      // is deep green, not black.
      reflectedLight.indirectDiffuse*=${winter?'mix(.66,1.18,crownAO)*mix(.82,1.09,crownHue)':'mix(1.95,2.3,crownAO)'}*mix(vec3(.88,.98,1.),vec3(1.),rise);
      reflectedLight.indirectSpecular*=crownAO;
      reflectedLight.directDiffuse*=mix(1.,crownAO,.4);
      ${leafSpeckle}
      leafAccess=mix(.43,1.,crownAO);
    }
    #if NUM_DIR_LIGHTS > 0
      vec3 sunDir=directionalLights[0].direction;
      float sunHeight=smoothstep(.0,.32,dot(up,sunDir));
      if(sunHeight>0.){
        vec3 viewRay=-viewDir;
        float through=max(0.,dot(viewRay,sunDir));
        float warm=through*through*through*through;
        float crownEdge=clamp(max(1.-shape.z,.75*smoothstep(.3,.56,leafClump.z)),.05,1.);
        float thin=smoothstep(.025,.19,diffuseColor.g);
        ${leafTransmission}
        vec3 light=diffuseColor.rgb*transmission*thin*leafAccess;
        float nearCrown=1.-smoothstep(7.,18.,viewDist);
        if(nearCrown>0.){
          float under=smoothstep(.09,.52,dot(viewRay,up));
          float foliage=smoothstep(.001,.022,diffuseColor.g-max(.76*diffuseColor.r,diffuseColor.b));
          float scatter=nearCrown*under*foliage*(1.-smoothstep(.10,.34,diffuseColor.g));
          light+=diffuseColor.rgb*vec3(.55,.73,.32)*scatter*(.65+.35*branch.z);
        }
        reflectedLight.indirectDiffuse+=light*directionalLights[0].color*sunHeight;
      }
    #endif
  `)
  crownLamps(s)
  bounceShader(s,'leaf')
}
