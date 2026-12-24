import {mirroredWater} from './waterMirror.ts'
import {time,waterWaves} from './surface.ts'
import type {windowProbes} from './reflections.ts'
import {projection} from './windowLight.ts'
import * as T from 'three'
// Reuse the scene depth. A small sample radius keeps window recesses and
// stair treads grounded without darkening the far side of a street.
export function optics(renderer:T.WebGLRenderer,cam:T.PerspectiveCamera,scene:T.Scene,road:ReturnType<typeof windowProbes>['road']){
  const supported=renderer.extensions.has('EXT_color_buffer_float')
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  const night={value:0},rain={value:false}
  const dims=new T.Vector2(),post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const m=new T.ShaderMaterial({
    uniforms:{...road,rain,waterTime:time,waves:{value:waterWaves},waterProjection:{value:cam.projectionMatrix},eyeWorld:{value:cam.matrixWorld},night,image:{value:target.texture},depthMap:{value:target.depthTexture},size:{value:dims},invProjection:{value:cam.projectionMatrixInverse}},
    depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
    uniform bool rain;
    uniform mat4 eyeWorld;
    uniform samplerCube streetSky,lastSky;
    uniform vec3 streetCenter,lastCenter;
    uniform float streetMix,streetReady;
    ${projection}
    uniform float night;
    uniform sampler2D image,depthMap;
    uniform vec2 size;
    uniform mat4 invProjection;
    varying vec2 st;
    // Standard perspective unprojection via 4 matrix entries instead of full mat4*vec4 per tap.
    vec3 point(vec2 uv){
      vec2 ndc=uv*2.-1.;
      float zndc=texture2D(depthMap,uv).r*2.-1.;
      float invW=1./(invProjection[2][3]*zndc+invProjection[3][3]);
      return vec3(ndc.x*invProjection[0][0]*invW,ndc.y*invProjection[1][1]*invW,-invW);
    }
    ${mirroredWater}
    float shade(vec3 p,vec3 nor){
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
    // Threshold the linear HDR buffer before tone mapping. Reuse this pass
    // so daytime views need neither a bloom target nor another draw.
    vec3 bloom(){
      vec3 spill=vec3(0.);
      for(int i=0;i<8;i++){
        float a=float(i)*2.39996;
        vec2 stepUV=vec2(cos(a),sin(a))*(1.5+float(i)*.69)/size;
        vec3 light=texture2D(image,st+stepUV).rgb;
        spill+=min(light,vec3(3.))*smoothstep(.6,1.6,max(light.r,max(light.g,light.b)));
      }
      return spill*.018;
    }
    void main(){
      vec4 pixel=texture2D(image,st);
      vec3 p=point(st);
      vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
      vec3 color=pixel.rgb*shade(p,normal);
      if(pixel.a>1.94)color=waterMirror(p,color);
      if(rain&&streetReady>.5&&pixel.a<.99&&-p.z<35.){
        vec3 pos=(eyeWorld*vec4(p,1.)).xyz;
        vec3 ray=mat3(eyeWorld)*reflect(normalize(p),normal);
        vec3 street=textureLod(streetSky,streetRay(pos-streetCenter,ray),1.85).rgb;
        if(streetMix<1.)street=mix(textureLod(lastSky,streetRay(pos-lastCenter,ray),1.85).rgb,street,streetMix);
        float edge=1.-clamp(dot(-normalize(p),normal),0.,1.);
        color+=street*(1.-pixel.a)*(.055+.26*edge*edge)*(1.-smoothstep(15.,35.,-p.z));
      }
      if(night>.01)color+=night*bloom();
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
  return (quality:number,darkness:number,wet:boolean)=>{
    rain.value=wet
    night.value=darkness
    renderer.info.reset()
    if(!quality||!supported){renderer.render(scene,cam);return}
    renderer.getDrawingBufferSize(dims)
    target.setSize(dims.x,dims.y)
    renderer.setRenderTarget(target);renderer.render(scene,cam)
    renderer.setRenderTarget(null);renderer.render(post,ortho)
  }
}
