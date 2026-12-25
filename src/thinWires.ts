import * as T from 'three'

// Trolley wires and their steel ropes. Anything thicker stays a plain rod.
export const wireLimit=.027
// Rows of the drawing buffer, written before each frame.
export const wireRows={value:800}

// A contact wire is 21 mm thick: narrower than a pixel from about 14 m, so its
// samples used to blink in and out. Never draw it thinner than one pixel, and
// fade it by the same ratio so the line keeps its true weight.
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
    shader.vertexShader='uniform float wireRows; varying float vWire;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vWire=0.;
      #ifdef USE_INSTANCING
        float thickness=max(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
        if(thickness<${wireLimit}){
          float reach=-(modelViewMatrix*instanceMatrix*vec4(0.,position.y,0.,1.)).z;
          // Pixels per wire thickness fall as 1/z; their inverse is linear
          // along the segment, so interpolation stays exact.
          vWire=2.*reach/(projectionMatrix[1][1]*wireRows*thickness);
          transformed.xz*=max(1.,vWire);
        }
      #endif`)
    shader.fragmentShader='varying float vWire;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      #include <opaque_fragment>
      gl_FragColor.a=1./max(1.,vWire);`)
  }
  return material
}

// Wires blend over whatever is already drawn, so they follow the poles.
export function wiresLast<S extends [T.Matrix4,unknown]>(stamps:S[]){
  const thin=({elements:e}:T.Matrix4)=>Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[8],e[9],e[10]))<wireLimit
  const wires=stamps.filter(([m])=>thin(m))
  return wires.length?[...stamps.filter(([m])=>!thin(m)),...wires]:stamps
}
