import type {Material} from 'three'

// Stored loss is relative to the current sky, so changing the time or
// weather needs no new bake. Fade on vertices before the far LOD.
export const skyDay={value:0}
export function skyLighting(shader:Parameters<Material['onBeforeCompile']>[0]){
  shader.uniforms.skyDay=skyDay
  shader.vertexShader='uniform float skyDay; attribute vec3 skyLoss; varying vec3 vSkyLight;\n'+shader.vertexShader.replace(
    '#include <project_vertex>',`#include <project_vertex>
    float skyReach=1.-smoothstep(95.,190.,length(mvPosition.xyz));
    vSkyLight=1.-skyLoss*(.91*skyDay*skyReach);`)
  shader.fragmentShader='varying vec3 vSkyLight;\n'+shader.fragmentShader.replace(
    '#include <aomap_fragment>','#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=vSkyLight;')
}
