import type {Material} from 'three'

// Stored loss is relative to the current sky, so changing the time or
// weather needs no new bake. Fade on vertices before the far LOD.
export const skyDay={value:0}
// Share of the daylight that comes through a closed cloud layer, 0 in clear
// weather. Shaders and the film grade answer a blue sky and a warm sun with
// tints of their own. Under cloud there is neither.
export const cloudLight={value:0}
export function skyLighting(shader:Parameters<Material['onBeforeCompile']>[0]){
  shader.uniforms.skyDay=skyDay
  shader.vertexShader='uniform float skyDay; attribute vec3 skyLoss; varying vec4 vSkyLight;\n'+shader.vertexShader.replace(
    '#include <project_vertex>',`#include <project_vertex>
    float skyReach=1.-smoothstep(95.,190.,length(mvPosition.xyz));
    vec3 shelter=skyLoss;
    #ifdef USE_AOMAP
      // Sheltered facades receive less warm ground bounce. Keep the
      // existing endpoints for open sky and completely enclosed samples.
      shelter+=vec3(.53,.38,.16)*skyLoss*(1.-skyLoss);
    #endif
    vSkyLight=vec4(1.-shelter*(.91*skyDay*skyReach),skyDay*skyReach);`)
  shader.fragmentShader=`
    varying vec4 vSkyLight;
    // Use the existing contact mask only on the direct diffuse term.
    // When shadow maps cover the sun, retain just the tight contact core.
    float daylightContact(float exposure){
      float joint=(1.-exposure)*vSkyLight.a;
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        return 1.-.48*joint*joint;
      #else
        // The two masks can describe the same wall. Never stack them.
        float enclosed=max(0.,.88-vSkyLight.g);
        return 1.-max(.85*joint,.66*enclosed);
      #endif
    }
  `+shader.fragmentShader.replace('#include <aomap_fragment>',`
    #include <aomap_fragment>
    reflectedLight.indirectDiffuse*=vSkyLight.rgb;
    #ifdef USE_AOMAP
      if(vSkyLight.a>.001){
        reflectedLight.directDiffuse*=daylightContact(ambientOcclusion);
        #if NUM_DIR_LIGHTS > 0
          // Sills, belts and eaves are thinner than a texel of the shadow map.
          // Under a high sun their shade hangs right below them, where the
          // baked mask is darkest.
          float overhead=smoothstep(.25,.8,dot(directionalLights[0].direction,viewMatrix[1].xyz));
          reflectedLight.directDiffuse*=1.-.5*overhead*vSkyLight.a*smoothstep(.12,.5,1.-ambientOcclusion);
        #endif
      }
    #endif
  `)
}
