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
    s.vertexShader='attribute float crownFoot; varying float rimFade; varying vec3 crownRight;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      rimFade=crownFoot;
      crownRight=normalize(mat3(modelViewMatrix)*instanceMatrix[0].xyz);`)
    s.fragmentShader=`uniform sampler2D crownNormal;
      uniform sampler2D leafNormal;
      varying vec3 crownRight;
      varying float rimFade;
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
    `).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
      vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
      vec3 branch=texture2D(leafNormal,vMapUv).rgb*2.-1.;
      vec3 shape=texture2D(crownNormal,vMapUv).rgb*2.-1.;
      vec3 forward=normalize(cross(crownRight,up));
      vec2 tilt=shape.xy*.78+branch.xy*.48;
      normal=normalize(up*(.94+tilt.y*.69)+crownRight*tilt.x+
        forward*dot(forward,normalize(vViewPosition))*(.24+.2*shape.z));
    `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        // A leaf card represents several layers. Scatter some illumination
        // through shaded leaves, with a stronger lobe when looking into the sun.
        vec3 sunDir=directionalLights[0].direction;
        vec3 viewRay=-normalize(vViewPosition);
        float through=max(0.,dot(viewRay,sunDir));
        float warm=through*through*through*through;
        float crownEdge=clamp(1.-shape.z,.05,1.);
        float sunHeight=smoothstep(.0,.32,dot(up,sunDir));
        float thin=smoothstep(.025,.19,diffuseColor.g);
        // Backlit crown edges glow most: thin outer leaves pass the most sun.
        vec3 transmission=vec3(.94,1.,.56)*(.145+warm*(.24+.34*crownEdge)+.075*crownEdge);
        // The underside of a nearby canopy receives transmitted daylight
        // even where its own upper cards occlude the directional shadow map.
        float under=smoothstep(.09,.52,dot(viewRay,up));
        float nearCrown=1.-smoothstep(7.,18.,length(vViewPosition));
        float foliage=smoothstep(.001,.022,diffuseColor.g-max(.76*diffuseColor.r,diffuseColor.b));
        float scatter=nearCrown*under*foliage*(1.-smoothstep(.10,.34,diffuseColor.g));
        vec3 light=diffuseColor.rgb*transmission*thin+
          diffuseColor.rgb*vec3(.74,.73,.44)*scatter*(.65+.35*branch.z);
        reflectedLight.indirectDiffuse+=light*directionalLights[0].color*sunHeight;
      #endif
    `)
  }
  return m
})
