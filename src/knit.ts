import type {MeshStandardMaterial,WebGLProgramParametersWithUniforms} from 'three'

export function knit(m:MeshStandardMaterial){
  m.roughness=.94
  // GLTFLoader flips the tangent-space Y scale for some UV layouts.
  // Retain that orientation and the grain when the tint changes.
  if(m.normalMap)m.normalScale.multiplyScalar(1.55)
}

// Evaluate in unposed metres so the weave stays attached to the garment.
// Two oblique tension lines leave each armpit. A looser fold gathers above
// the waistband. Project the relief along the actual skinned surface.
export function drape(s:WebGLProgramParametersWithUniforms,source:string){
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    {
      vec4 clothPoint=${source};
      vec3 p=clothPoint.xyz;
      float fit=clothPoint.w;
      float side=abs(p.x);
      float width=clamp(length(fwidth(p)),.0004,.1);
      float fade=1.-smoothstep(.009,.032,width);
      float panel=(1.-smoothstep(.143,.206,side))*smoothstep(.016,.067,abs(p.z-.015));
      float seam=abs(p.y-.92-.012*sin(p.x*15.+fit));
      float waist=smoothstep(.91,.96,p.y)*(1.-smoothstep(1.,1.225,p.y));
      float shoulder=smoothstep(.032,.125,side)*smoothstep(1.11,1.26,p.y)*(1.-smoothstep(1.35,1.424,p.y));
      float pull=p.y-.61*side-.025*sin(p.x*15.+.8*fit)-.06*p.x;
      float twist=p.y+.021*sin(19.*p.x+fit)+.12*p.x+.038*p.z;
      float seamA=(twist-.988-.11*p.x)*49.;
      float seamB=(twist-1.049+.18*p.x-.014*sin(fit))*36.;
      float a=seamA*exp(-seamA*seamA)*2.73*(.62+2.35*p.x)
             +seamB*exp(-seamB*seamB)*2.28*(.65-2.2*p.x);
      a*=.29+.71*smoothstep(.019,.14,side);
      float b=sin(83.*pull)+.42*sin(145.*pull+.3*fit);
      float strain=panel*(a*waist+.64*b*shoulder);
      float ridge=1.-smoothstep(.001,.006+width,seam);
      float h=fade*(.0036*strain+.0013*ridge);
      vec3 u=dFdx(-vViewPosition),v=dFdy(-vViewPosition);
      vec3 across=cross(v,normal),down=cross(normal,u);
      float det=dot(u,across);
      vec3 grad=(dFdx(h)*across+dFdy(h)*down)*sign(det)/max(abs(det),.0000001);
      normal=normalize(normal-grad/(1.+length(grad)));
      diffuseColor.rgb*=1.+fade*(.105*strain-.145*ridge);
      // Uneven yarn: short slubs along the rows, gone before they can shimmer.
      float near=1.-smoothstep(.0012,.0045,width);
      if(near>0.){
        vec2 q=vec2(p.x+p.z,p.y)*vec2(190.,620.),c=floor(q);
        float slub=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);
        float row=.5+.5*cos(6.2832*q.y);
        diffuseColor.rgb*=1.+near*(.13*(slub-.5)+.07*(row-.5));
      }
    }
  `)
}
