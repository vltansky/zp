import * as T from 'three'

// Reuse the canopy stamps beyond the shadow cascade. The projected quad
// follows the sampled ground slope, keeping snow visible between branches.
export function winterShade(sun:T.IUniform,light:T.IUniform,branches:T.Texture|null){
  return new T.ShaderMaterial({
    uniforms:{sun,light,branches:{value:branches}},
    side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    // Preserve the surface flags in alpha for the reflections pass.
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`
      uniform vec3 sun;
      uniform float light;
      varying vec2 twig;
      varying float power;
      void main(){
        vec3 foot=instanceMatrix[3].xyz;
        vec2 slope=vec2(instanceMatrix[0].y,instanceMatrix[2].y);
        float d=distance(cameraPosition,foot);
        power=light*smoothstep(50.,108.,d)*(1.-smoothstep(385.,585.,d));
        vec2 axis=-normalize(sun.xz+vec2(.00001));
        float stretch=clamp(length(sun.xz)/max(.32,sun.y-dot(slope,sun.xz)),.36,2.35);
        float h=instanceMatrix[1].y,r=min(instanceMatrix[0].x,h*.94);
        vec2 uv=position.xz*.5+.5;
        // Flip only the texture, keeping the stem rooted along the light axis.
        twig=vec2(position.x*sign(fract(dot(foot.xz,vec2(.371,.613)))-.5),position.z)*.5+.5;
        vec2 offset=axis*(stretch*h*uv.y*1.62)
          +vec2(axis.y,-axis.x)*position.x*r;
        vec3 p=foot+vec3(offset.x,dot(slope,offset),offset.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D branches;
      varying vec2 twig;
      varying float power;
      void main(){
        // Beyond the cascade the trunk bridges the ground contact to the bare
        // crown. Fade the fine twigs before they collapse into a solid patch.
        float wood=texture2D(branches,twig,-.35).a;
        vec2 p=twig*2.-1.;
        float rim=1.-smoothstep(.45,1.,dot(p,p));
        float stem=(1.-smoothstep(.012,.054,abs(p.x)))*(1.-smoothstep(.14,.54,twig.y));
        float contact=1.-smoothstep(0.,.18,length(vec2(p.x,twig.y*2.)));
        float crown=rim*(.12+.62*smoothstep(.025,.36,wood));
        gl_FragColor=vec4(.10,.18,.30,power*max(crown,max(.46*stem,.59*contact)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}
