import * as T from 'three'
import {texture,time} from './surface.ts'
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

const volume=texture(shape,false)
const maps=[oakNormal,lindenNormal,lindenAltNormal,beechNormal,firNormal]

// Rooted grass has no crown. Its lighting remains independent of the canopy.
export const upright:T.Material['onBeforeCompile']=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\nnormal=mat3(viewMatrix)*vec3(0.,1.,0.);')
}

export const leaves=[oak,linden,lindenAlt,beech,fir].map((src,i)=>{
  const m=new T.MeshLambertMaterial({map:texture(src),side:T.DoubleSide,alphaTest:.28,alphaToCoverage:true})
  const detail=texture(maps[i],false)
  m.onBeforeCompile=s=>{
    // The same two fields work on full trees and cropped branches. Use a
    // common upward bias so intersecting cards do not alternate lit/dark faces.
    s.uniforms.crownNormal={value:volume}
    s.uniforms.leafNormal={value:detail}
    s.uniforms.windClock=time
    s.vertexShader=`attribute float crownFoot;
      uniform float windClock;
      varying float rimFade;
      varying vec3 crownRight;
      varying float treeSeed;
      varying float crownDepth;
    `+s.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      rimFade=crownFoot;
      vec3 instPos=vec3(0.);
      #ifdef USE_INSTANCING
        instPos=instanceMatrix[3].xyz;
        crownRight=normalize(mat3(modelViewMatrix)*instanceMatrix[0].xyz);
      #else
        crownRight=normalize(mat3(modelViewMatrix)*vec3(1.,0.,0.));
      #endif
      treeSeed=fract(sin(dot(instPos.xz,vec2(12.9898,78.233)))*43758.5453);
      // Radial distance from inner lower core for volumetric canopy self-occlusion.
      crownDepth=clamp(length(vec2(position.x*1.85,(position.y-.08)*1.35)),0.,1.);
      // Gentle two-frequency canopy wind sway anchored near the crown base.
      float swayMask=smoothstep(-.48,.48,position.y);
      float gust=sin(windClock*1.15+instPos.x*.09+instPos.z*.07+treeSeed*6.283);
      float flutter=sin(windClock*3.4+position.x*9.+position.y*7.+treeSeed*19.)*.18;
      transformed.x+=(gust*.032+flutter*.014)*swayMask;
      transformed.z+=(cos(windClock*.88+instPos.z*.11+treeSeed*5.1)*.024)*swayMask;`)
    s.fragmentShader=`uniform sampler2D crownNormal;
      uniform sampler2D leafNormal;
      varying vec3 crownRight;
      varying float rimFade;
      varying float treeSeed;
      varying float crownDepth;
    `+s.fragmentShader.replace('#include <alphatest_fragment>',`
      // Only the survey hull supplies crownFoot. Plain branch and shrub
      // quads get the WebGL default zero and retain their authored edges.
      // The other two crossed planes retain the silhouette when viewed
      // edge-on. Suppress the paper-thin bright stripe at the summit.
      if(rimFade!=0.){
        vec3 axis=normalize(cross(crownRight,mat3(viewMatrix)*vec3(0.,1.,0.)));
        float facing=abs(dot(axis,normalize(vViewPosition)));
        diffuseColor.a*=smoothstep(.065,.38,facing);
      }
      if(rimFade>0.){
        float gaps=smoothstep(.01,.21,diffuseColor.g);
        float fade=smoothstep(.02,.96,1.-rimFade+(gaps-.55)*.42);
        diffuseColor.a*=fade;
      }
      #include <alphatest_fragment>
      // Per-tree botanical hue & brightness variation breaks identical avenue clones.
      vec3 botTint=mix(vec3(.92,1.03,.88),vec3(1.07,.98,.86),treeSeed);
      diffuseColor.rgb*=botTint*(.91+.16*fract(treeSeed*7.13));
    `).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
      vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
      vec3 branch=texture2D(leafNormal,vMapUv).rgb*2.-1.;
      vec3 shape=texture2D(crownNormal,vMapUv).rgb*2.-1.;
      vec3 forward=normalize(cross(crownRight,up));
      vec2 tilt=shape.xy*.88+branch.xy*.56;
      normal=normalize(up*(.90+tilt.y*.74)+crownRight*tilt.x+
        forward*dot(forward,normalize(vViewPosition))*(.26+.24*shape.z));
    `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      // Volumetric inner-crown ambient occlusion: deeper, cooler shade inside the
      // canopy core and undersides, brighter sunlit foliage at the outer crown rim.
      float outerRim=clamp(crownDepth*.72+(1.-clamp(shape.z,0.,1.))*.38,0.,1.);
      float crownAO=mix(.64,1.08,outerRim);
      reflectedLight.indirectDiffuse*=mix(vec3(.78,.88,1.),vec3(1.),outerRim)*crownAO;
      reflectedLight.directDiffuse*=mix(.76,1.08,outerRim);
      #if NUM_DIR_LIGHTS > 0
        // A leaf card represents several layers. Scatter warm sunlight through
        // shaded leaves, peaking when looking toward the sun across outer twigs.
        vec3 sunDir=directionalLights[0].direction;
        vec3 viewRay=-normalize(vViewPosition);
        float through=max(0.,dot(viewRay,sunDir));
        float warm=through*through*through*through;
        float crownEdge=clamp(1.-shape.z,.05,1.);
        float sunHeight=smoothstep(.0,.32,dot(up,sunDir));
        float thin=smoothstep(.022,.19,diffuseColor.g);
        vec3 transmission=vec3(.98,1.06,.48)*(.17+.44*warm+.11*crownEdge)*(0.7+0.5*outerRim);
        // The underside of a nearby canopy receives transmitted daylight
        // even where its own upper cards occlude the directional shadow map.
        float under=smoothstep(.09,.52,dot(viewRay,up));
        float nearCrown=1.-smoothstep(7.,20.,length(vViewPosition));
        float foliage=smoothstep(.001,.022,diffuseColor.g-max(.76*diffuseColor.r,diffuseColor.b));
        float scatter=nearCrown*under*foliage*(1.-smoothstep(.10,.34,diffuseColor.g));
        vec3 light=diffuseColor.rgb*transmission*thin+
          diffuseColor.rgb*vec3(.78,.79,.42)*scatter*(.65+.35*branch.z);
        reflectedLight.indirectDiffuse+=light*directionalLights[0].color*sunHeight;
      #endif
    `)
  }
  return m
})
