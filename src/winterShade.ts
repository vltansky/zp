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
        power=light*smoothstep(56.,133.,d)*(1.-smoothstep(340.,525.,d));
        vec2 axis=-normalize(sun.xz+vec2(.00001));
        float stretch=clamp(length(sun.xz)/max(.32,sun.y-dot(slope,sun.xz)),.36,2.35);
        float h=instanceMatrix[1].y,r=min(instanceMatrix[0].x,h*.94);
        twig=position.xz*.5+.5;
        vec2 offset=axis*(stretch*h*twig.y*1.62+position.z*r*.57)
          +vec2(axis.y,-axis.x)*position.x*r;
        vec3 p=foot+vec3(offset.x,dot(slope,offset),offset.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D branches;
      varying vec2 twig;
      varying float power;
      void main(){
        float wood=texture2D(branches,twig,-.65).a;
        vec2 p=twig*2.-1.;
        float rim=1.-smoothstep(.45,1.,dot(p,p));
        gl_FragColor=vec4(.10,.18,.30,power*rim*(.15+.52*smoothstep(.045,.46,wood)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}
