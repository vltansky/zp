import * as T from 'three'
import type {World} from './geography.ts'
import type {Atmosphere} from './light.ts'

// One probe on each side of the corner avoids reflecting the school in the
// inner court. Targets belong to the renderer, never to an evicted street tile.
export function windowProbes(renderer:T.WebGLRenderer,scene:T.Scene,world:World,material:T.MeshStandardMaterial){
  const probes=[[18,-133],[-10,-141],[14,-167]].map(([x,z])=>{
    const rt=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
    const camera=new T.CubeCamera(.32,105,rt)
    camera.position.set(x,world.height(x,z)+4.15,z)
    return {camera,texture:rt.texture,key:''}
  })
  const ready={value:0}
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{
      laneSky:{value:probes[0].texture},yardSky:{value:probes[1].texture},frontSky:{value:probes[2].texture},ready
    })
    s.vertexShader='varying vec3 sitePos;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsitePos=(modelMatrix * vec4(position,1.)).xyz;')
    s.fragmentShader=`
      varying vec3 sitePos;
      uniform samplerCube laneSky, yardSky, frontSky;
      uniform float ready;
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 tile=fract(vMapUv*4.);
      float nearestBorder=min(min(tile.x,tile.y),min(1.-tile.x,1.-tile.y));
      if(ready>0. && vMapUv.y>.25 && nearestBorder>.073 && distance(sitePos.xz,vec2(0.,-145.))<69.){
        vec3 N=transformDirectionByInverseViewMatrix(normal,viewMatrix);
        vec3 toEye=normalize(cameraPosition-sitePos);
        vec3 ray=reflect(-toEye,N);
        float edge=1.-clamp(dot(toEye,N),0.,1.);
        float skyFade=smoothstep(.10,.38,ray.y);
        float fresnel=.20+.45*pow(edge,2.)+.19*skyFade;
        float metal=1.-smoothstep(.38,.68,max(diffuseColor.r,diffuseColor.g));
        vec3 local=N.x>.72?textureCube(laneSky,ray,1.15).rgb:
          N.z<-.68?textureCube(frontSky,ray,1.15).rgb:textureCube(yardSky,ray,1.15).rgb;
        vec3 reflected=local*vec3(.86,.977,1.12);
        reflected+=skyFade*(local.r+local.g)*vec3(.55,.58,.65);
        // A photo taken looking along the lane shows a strong sky reflection
        // at grazing angles. Dim it automatically at dusk with the local sky.
        float glint=smoothstep(.32,.79,edge)*skyFade*smoothstep(.76,.79,N.x);
        reflected+=vec3(.83,.91,1.)*glint*min(1.,(local.b+local.g)*10.)*2.1;
        outgoingLight=mix(outgoingLight,reflected,fresnel*metal*ready*smoothstep(.073,.096,nearestBorder));
      }
      #include <opaque_fragment>`)
  }
  let previous=''
  return (eye:T.Vector3,sky:Atmosphere,settled:boolean)=>{
    if(!sky.quality||Math.hypot(eye.x,eye.z+145)>105){ready.value=0;return}
    const key=sky.weather+':'+Math.round(sky.hour*4)
    if(previous!==key){previous=key;ready.value=0;return}
    if(!settled)return
    const probe=probes.find(q=>q.key!==key)
    if(probe){
      // Avoid feedback while writing a texture the glass normally samples.
      // Reuse the main view's shadow rather than rendering it six more times.
      const old=renderer.shadowMap.autoUpdate
      const pendingShadow=sky.sun.shadow.needsUpdate
      renderer.shadowMap.autoUpdate=false
      // CubeCamera renders six auxiliary views; leave any pending main-view
      // shadow refresh for the next gameplay frame instead of consuming it here.
      sky.sun.shadow.needsUpdate=false
      material.visible=false
      try{probe.camera.update(renderer,scene);probe.key=key}
      finally{material.visible=true;renderer.shadowMap.autoUpdate=old;sky.sun.shadow.needsUpdate=pendingShadow}
    }
    ready.value=probes.every(q=>q.key===key)?1:0
  }
}
