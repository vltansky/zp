import * as T from 'three'
// Reuse the scene depth. A small sample radius keeps window recesses and
// stair treads grounded without darkening the far side of a street.
export function optics(renderer:T.WebGLRenderer,cam:T.PerspectiveCamera,scene:T.Scene){
  const supported=renderer.extensions.has('EXT_color_buffer_float')
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  const dims=new T.Vector2(),post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const m=new T.ShaderMaterial({
    uniforms:{image:{value:target.texture},depthMap:{value:target.depthTexture},size:{value:dims},invProjection:{value:cam.projectionMatrixInverse}},
    depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
    uniform sampler2D image,depthMap;
    uniform vec2 size;
    uniform mat4 invProjection;
    varying vec2 st;
    vec3 point(vec2 uv){
      vec4 v=invProjection*vec4(uv*2.-1.,texture2D(depthMap,uv).r*2.-1.,1.);
      return v.xyz/v.w;
    }
    float shade(vec3 p){
      vec3 nor=normalize(cross(dFdx(p),dFdy(p)));
      float fall=smoothstep(.8,1.8,-p.z)*(1.-smoothstep(32.,92.,-p.z));
      if(fall<=0.)return 1.;
      vec2 radius=min(40.,size.y*.51/max(-p.z,.3))/size;
      float base=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))*6.283;
      float ao=0.;
      for(int n=0;n<14;n++){
        float a=base+float(n)*2.39996;
        float dist=(1.+float(n))/14.;
        vec3 ray=point(st+radius*vec2(cos(a),sin(a))*dist)-p;
        float l=length(ray);
        ao+=max(0.,dot(ray,nor)/max(.001,l)-.135)*(1.-smoothstep(.04,.88,l));
      }
      return 1.-min(.48,ao*.115)*fall;
    }
    void main(){
      vec3 color=texture2D(image,st).rgb;
      color*=shade(point(st));
      color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,.92);
      vec2 offset=st-.5;
      color*=1.039-.35*dot(offset,offset);
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(13.0141,75.1382)))*43579.93)-.5)*.011;
    }`
  })
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),m))
  renderer.info.autoReset=false
  return (quality:number)=>{
    renderer.info.reset()
    if(!quality||!supported){renderer.render(scene,cam);return}
    renderer.getDrawingBufferSize(dims)
    target.setSize(dims.x,dims.y)
    renderer.setRenderTarget(target);renderer.render(scene,cam)
    renderer.setRenderTarget(null);renderer.render(post,ortho)
  }
}
