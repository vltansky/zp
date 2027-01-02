import type {WebGLProgramParametersWithUniforms} from 'three'

// carFinish supplies the paint mask, axle locations and local axes in metres.
// Colour the base before lighting so the body keeps its reflections and wear.
export function finishBodyShader(shader:Pick<WebGLProgramParametersWithUniforms,'fragmentShader'|'uniforms'>,body:number){
  shader.uniforms.finishBodyCode={value:body}
  shader.fragmentShader='#define BODY_FINISH\nuniform float finishBodyCode;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    float weaveSheen=0.;
    float paintArea=1.-windowMask;
    #ifdef USE_MAP
      if(enamel.x>0.)paintArea*=enamelled;
    #endif
    float topPanel=smoothstep(.52,.84,abs(face.y))*smoothstep(.34,.56,bodyPos.y);
    if(finishBodyCode<1.5){
      float hood=topPanel*(1.-smoothstep(arches.x+.38,arches.x+.42,bodyPos.z));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.009,.011,.014),paintArea*hood);
    }else if(finishBodyCode<2.5){
      float edge=abs(abs(bodyPos.x)-.155);
      float aa=max(.002,fwidth(bodyPos.x));
      float bands=1.-smoothstep(.11-aa,.11+aa,edge);
      float inner=1.-smoothstep(.092-aa,.092+aa,edge);
      vec3 stripe=mix(vec3(.009),vec3(.88,.89,.9),inner);
      diffuseColor.rgb=mix(diffuseColor.rgb,stripe,paintArea*topPanel*bands);
    }else{
      vec3 axis=abs(face);
      vec2 uv=axis.y>max(axis.x,axis.z)?bodyPos.xz:(axis.x>axis.z?bodyPos.zy:bodyPos.xy);
      vec2 thread=vec2(uv.x+uv.y,uv.x-uv.y)*26.;
      float visible=1.-smoothstep(.35,1.1,max(fwidth(thread.x),fwidth(thread.y)));
      float weave=sin(thread.x*3.14159)*sin(thread.y*3.14159);
      weaveSheen=visible*weave*paintArea;
      vec3 graphite=vec3(.038,.041,.046)*(1.+.7*visible*weave);
      diffuseColor.rgb=mix(diffuseColor.rgb,graphite,paintArea);
    }
  `).replace('#include <opaque_fragment>',`
    outgoingLight*=1.+.36*weaveSheen;
    #include <opaque_fragment>
  `)
}
