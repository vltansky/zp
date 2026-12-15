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
  const m=new T.MeshLambertMaterial({map:texture(src),side:T.DoubleSide,alphaTest:.36})
  const detail=texture(maps[i],false)
  m.onBeforeCompile=s=>{
    // The same two fields work on full trees and cropped branches. Use a
    // common upward bias so intersecting cards do not alternate lit/dark faces.
    s.uniforms.crownNormal={value:volume}
    s.uniforms.leafNormal={value:detail}
    s.vertexShader='varying vec3 crownRight;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      crownRight=normalize(mat3(modelViewMatrix)*instanceMatrix[0].xyz);`)
    s.fragmentShader=`uniform sampler2D crownNormal;
      uniform sampler2D leafNormal;
      varying vec3 crownRight;
    `+s.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
      vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
      vec3 branch=texture2D(leafNormal,vMapUv).rgb*2.-1.;
      vec3 shape=texture2D(crownNormal,vMapUv).rgb*2.-1.;
      vec3 forward=normalize(cross(crownRight,up));
      vec2 tilt=shape.xy*.78+branch.xy*.48;
      normal=normalize(up*(.94+tilt.y*.69)+crownRight*tilt.x+
        forward*dot(forward,normalize(vViewPosition))*(.24+.2*shape.z));
    `)
  }
  return m
})
