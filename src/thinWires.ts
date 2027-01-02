import * as T from 'three'
import {wind,windGust,windTime} from './breeze.ts'

// Trolley wires and their steel ropes. Anything thicker stays a plain rod.
export const wireLimit=.027
// The free centre joint uses its own gauge in the shared box batch.
// Neither the mast ties nor the trolley contact lines should move.
export const centreTie=.0235
// Rows of the drawing buffer, written before each frame.
export const wireRows={value:800}

// A contact wire is 21 mm thick: narrower than a pixel from about 14 m, so its
// samples used to blink in and out. Spread subpixel coverage across the two
// adjoining rows so the line can move without snapping to a pixel centre.
// Page furniture shares one instanced draw for all its boxes. The wires stay
// in that draw, so this copy of the furniture material adds no draw call.
export function wireMaterial(base:T.MeshStandardMaterial){
  const material=base.clone()
  // Custom blending keeps the draw in the opaque pass. Colour fades over what
  // is behind; the alpha channel is a surface mask for optics.ts and stays 1.
  Object.assign(material,{blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor})
  material.userData.wires=true
  material.customProgramCacheKey=()=>'thin-wires'
  material.onBeforeCompile=shader=>{
    shader.uniforms.wireRows=wireRows
    shader.uniforms.windTime=windTime
    shader.uniforms.windGust=windGust
    shader.vertexShader='uniform float wireRows,windTime,windGust; varying vec2 vWire;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vWire=vec2(0.);
      #ifdef USE_INSTANCING
        float thickness=max(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
        if(thickness>0.&&thickness<${wireLimit}){
          mat4 frame=modelViewMatrix*instanceMatrix;
          vec3 centre=frame[3].xyz+frame[1].xyz*position.y;
          // The plane through eye and span gives signed line distance.
          // Interpolate in view space and divide by depth in the fragment.
          vec3 plane=cross(frame[1].xyz,frame[3].xyz);
          plane/=max(length(plane.xy),.00001);
          float pixel=max(0.,-2.*centre.z)/(abs(projectionMatrix[1][1])*wireRows);
          transformed.xz*=(max(thickness,pixel)+pixel)/thickness;
          vec3 offset=frame[0].xyz*transformed.x+frame[2].xyz*transformed.z;
          vWire=vec2(pixel,dot(plane,offset))/thickness;
          if(abs(thickness-${centreTie})<.00001&&position.y>0.){
            // Both halves end at the same low point, even on separate pages.
            vec3 joint=instanceMatrix[3].xyz+.5*instanceMatrix[1].xyz;
            float phase=windTime*2.2+dot(joint.xz,vec2(.11,.07));
            vec3 push=vec3(${wind[0]},.12,${wind[1]})*(.055+.042*sin(phase))*windGust;
            mat3 axes=mat3(instanceMatrix);
            transformed+=(transpose(axes)*push)/vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
          }
        }
      #endif`)
    shader.fragmentShader='varying vec2 vWire;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      #include <opaque_fragment>
      if(vWire.x>0.){
        float width=1./vWire.x;
        float coverage=clamp(1.+.5*max(width-1.,0.)-abs(vWire.y)*width,0.,1.);
        // Drop the empty fringe so it leaves no depth over the sky. Cut by
        // coverage: a far wire is faint at its very centre and must stay whole.
        if(coverage<.06)discard;
        gl_FragColor.a=min(1.,width)*coverage;
      }`)
  }
  return material
}

const thin=({elements:e}:T.Matrix4)=>Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[8],e[9],e[10]))<wireLimit
// Longer than any fence rail: a span that hangs over the street.
const span=(m:T.Matrix4)=>thin(m)&&Math.hypot(m.elements[4],m.elements[5],m.elements[6])>4
// Wires blend over whatever is already drawn, so they follow the poles. Long
// spans come last of all.
export function wiresLast<S extends [T.Matrix4,unknown]>(stamps:S[]){
  const wires=stamps.filter(([m])=>thin(m))
  return wires.length?[...stamps.filter(([m])=>!thin(m)),...wires.filter(([m])=>!span(m)),...wires.filter(([m])=>span(m))]:stamps
}

// A 21 mm wire is under half a texel of the sun's map. It hit some texels and
// missed the next, so its shadow was a row of dark dashes 64 cm apart on every
// path below. From six metres up the sun's disc blurs such a shadow to almost
// nothing. The spans are last in the draw, so the sun's pass stops before them.
const shaded=new WeakMap<T.InstancedMesh,number>()
export const spanStart=(mesh:T.InstancedMesh)=>shaded.get(mesh)??mesh.count
export function noWireShadow(mesh:T.InstancedMesh,start=firstSpan(mesh)){
  const {count}=mesh
  if(start>=count)return
  shaded.set(mesh,start)
  let drawn=count
  mesh.onBeforeShadow=()=>{drawn=mesh.count;mesh.count=start}
  mesh.onAfterShadow=()=>{mesh.count=drawn}
}
const one=new T.Matrix4()
function firstSpan(mesh:T.InstancedMesh){
  let start=mesh.count
  while(start){
    mesh.getMatrixAt(start-1,one)
    if(!span(one))break
    start--
  }
  return start
}
