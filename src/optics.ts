import type {streetRenderer} from './streetRenderer.ts'
import {warmScene,completeWarmup} from './warmScene.ts'
import {device} from './deviceProfile.ts'
import {mirroredWater} from './waterMirror.ts'
import {time,waterWaves} from './surface.ts'
import type {windowProbes} from './reflections.ts'
import {projection} from './windowLight.ts'
import * as T from 'three'
// Reuse the scene depth. A small sample radius keeps window recesses and
// stair treads grounded without darkening the far side of a street.
export function optics(renderer:T.WebGLRenderer,cam:T.PerspectiveCamera,scene:T.Scene,road:ReturnType<typeof windowProbes>['road']){
  const supported=renderer.extensions.has('EXT_color_buffer_float')
  // Keep subpixel wires visible on desktop. Phones can round two samples
  // up to four, duplicating the full float colour and depth targets.
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,samples:device.mobile?0:4,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  const night={value:0},rain={value:false}
  const sunUV={value:new T.Vector2()},sunTint={value:new T.Color()},sunRays={value:0},raySteps={value:0}
  const airDensity={value:0},horizon={value:new T.Color()},sunDir={value:new T.Vector3()},glow={value:0},disc={value:0}
  const sunPoint=new T.Vector3(),forward=new T.Vector3(),glare=new T.Color(1,.93,.78)
  const dims=new T.Vector2(),post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const quad=new T.PlaneGeometry(2,2)
  const vertexShader=`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`
  const depthUniforms={depthMap:{value:target.depthTexture},size:{value:dims},invProjection:{value:cam.projectionMatrixInverse}}
  const depthShader=`
    uniform sampler2D depthMap;
    uniform vec2 size;
    uniform mat4 invProjection;
    varying vec2 st;
    vec3 point(vec2 uv){
      // PerspectiveCamera's inverse is sparse. Keep the off-axis offset
      // and reconstruct view depth without a full matrix multiply per tap.
      float d=texture2D(depthMap,uv).r*2.-1.;
      vec2 xy=(uv*2.-1.)*vec2(invProjection[0].x,invProjection[1].y)+invProjection[3].xy;
      return vec3(xy,invProjection[3].z)/(invProjection[2].w*d+invProjection[3].w);
    }
  `
  // One byte per pixel, no additional depth buffer or multisampling.
  const ao=new T.WebGLRenderTarget(1,1,{format:T.RedFormat,depthBuffer:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const ambient=new T.Scene()
  ambient.add(new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:depthUniforms,depthTest:false,depthWrite:false,vertexShader,
    fragmentShader:`
    ${depthShader}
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
    void main(){gl_FragColor=vec4(shade(point(st)),0.,0.,1.);}`
  })))
  const m=new T.ShaderMaterial({
    uniforms:{...road,rain,waterTime:time,waves:{value:waterWaves},waterProjection:{value:cam.projectionMatrix},eyeWorld:{value:cam.matrixWorld},night,sunUV,sunTint,sunRays,raySteps,airDensity,horizon,sunDir,glow,disc,image:{value:target.texture},...depthUniforms,occlusion:{value:ao.texture}},
    depthTest:false,depthWrite:false,
    vertexShader,
    fragmentShader:`
    uniform bool rain;
    uniform mat4 eyeWorld;
    uniform samplerCube streetSky,lastSky;
    uniform vec3 streetCenter,lastCenter;
    uniform float streetMix,streetReady;
    ${projection}
    uniform float night;
    uniform vec2 sunUV;
    uniform vec3 sunTint;
    uniform float sunRays;
    uniform int raySteps;
    uniform vec3 horizon,sunDir;
    uniform float glow,disc,airDensity;
    uniform sampler2D image,occlusion;
    ${depthShader}
    ${mirroredWater}
    // Filter only ambient occlusion. Reject neighbours off the local
    // surface plane, so tilted roads stay smooth without bleeding onto cars.
    float filteredShade(vec3 p,vec3 normal){
      if(-p.z>=92.||-p.z<=.8)return 1.;
      float tolerance=max(.006,-p.z*.001);
      float sum=2.*texture2D(occlusion,st).r,weight=2.;
      for(int i=0;i<4;i++){
        vec2 axis=i<2?vec2(1.,0.):vec2(0.,1.);
        vec2 uv=st+axis*(i%2==0?1.:-1.)/size;
        vec3 delta=point(uv)-p;
        float w=1.-smoothstep(tolerance,3.*tolerance,abs(dot(normal,delta)));
        w*=1.-smoothstep(.1,.4,abs(delta.z));
        sum+=w*texture2D(occlusion,uv).r;
        weight+=w;
      }
      return sum/weight;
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
    // Light shafts: march from the pixel toward the sun and count open sky.
    // Crowns, cornices and wires cut the bright halo around the sun into
    // beams. The depth buffer already marks the sky, so no extra pass is needed.
    float shafts(){
      vec2 aspect=vec2(size.x/size.y,1.);
      vec2 toSun=sunUV-st;
      vec2 delta=toSun/float(raySteps);
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      vec2 uv=st+delta*jitter;
      float weight=1.,light=0.;
      for(int i=0;i<32;i++){
        if(i>=raySteps)break;
        if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.&&texture2D(depthMap,uv).r>.99999){
          float d=length((uv-sunUV)*aspect);
          light+=weight*(exp(-d*7.)*.3+exp(-d*20.)*1.6);
        }
        weight*=.965;
        uv+=delta;
      }
      return light/float(raySteps);
    }
    // Recolour part of the existing exponential fog instead of applying
    // a second veil. A broad cool sky term and warm forward scattering
    // share the scene's visibility range, including the long river views.
    vec3 aerialLight(vec3 color,vec3 p){
      float opticalDepth=max(0.,-p.z-18.)*airDensity;
      vec3 ray=normalize(mat3(eyeWorld)*p);
      float cosine=clamp(dot(ray,sunDir),-1.,1.);
      float rayleigh=.75*(1.+cosine*cosine);
      float forward=pow(max(cosine,0.),8.);
      float scatter=1.-exp(-opticalDepth*opticalDepth);
      vec3 sky=vec3(.45,.63,.89)*rayleigh;
      vec3 dust=sunTint*(.21+.64*forward);
      vec3 tint=mix(sky+dust,horizon,glow*.7);
      return max(vec3(0.),color+(tint-horizon)*(.56*scatter));
    }
    // Summer haze: the open sky pales into the same warm dust as the fog, so
    // the far streets and the sky meet without a cool grey seam. A low sun
    // adds a broad amber glow along the horizon on its side.
    vec3 skyHaze(vec3 color,vec3 p){
      vec3 ray=normalize(mat3(eyeWorld)*normalize(p));
      float e=max(ray.y,0.);
      float band=exp(-e*7.5)*.62+exp(-e*2.2)*.1;
      vec3 tint=horizon*1.12;
      float toward=max(dot(normalize(ray.xz),normalize(sunDir.xz+vec2(1e-5))),0.);
      tint+=sunTint*glow*(.25+1.1*toward*toward*toward)*exp(-e*4.);
      vec3 hazed=mix(color,tint,clamp(band+glow*.25*exp(-e*3.),0.,.9));
      // The sun itself: a hot disc with a wide warm corona. Blue sky shows
      // it fully; the white cloud texture only lets the corona through.
      float c=dot(ray,normalize(sunDir));
      float blue=smoothstep(.1,.32,(color.b-color.r)/max(color.b,.001));
      float rise=smoothstep(-.02,.015,sunDir.y)*disc;
      float core=smoothstep(.99955,.99972,c)*mix(.2,1.,blue);
      float corona=pow(max(c,0.),500.)*2.4+pow(max(c,0.),60.)*.45+pow(max(c,0.),10.)*.1;
      vec3 light=sunTint*mix(vec3(1.),vec3(1.,.9,.75),glow);
      return hazed+light*rise*(core*22.+corona*mix(.55,1.,blue));
    }
    void main(){
      vec4 pixel=texture2D(image,st);
      vec3 p=point(st);
      vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
      vec3 color=pixel.rgb*filteredShade(p,normal);
      if(pixel.a>1.94)color=waterMirror(p,color);
      if(rain&&streetReady>.5&&pixel.a<.99&&-p.z<35.){
        vec3 pos=(eyeWorld*vec4(p,1.)).xyz;
        vec3 ray=mat3(eyeWorld)*reflect(normalize(p),normal);
        vec3 street=textureLod(streetSky,streetRay(pos-streetCenter,ray),1.85).rgb;
        if(streetMix<1.)street=mix(textureLod(lastSky,streetRay(pos-lastCenter,ray),1.85).rgb,street,streetMix);
        float edge=1.-clamp(dot(-normalize(p),normal),0.,1.);
        color+=street*(1.-pixel.a)*(.055+.26*edge*edge)*(1.-smoothstep(15.,35.,-p.z));
      }
      if(texture2D(depthMap,st).r>.9999998&&dot(horizon,horizon)>0.)color=skyHaze(color,p);
      else if(airDensity>0.&&-p.z>18.&&pixel.a<1.94)color=aerialLight(color,p);
      if(night>.01)color+=night*bloom();
      if(sunRays>.001){
        // Air beyond a few metres scatters more; the sky keeps a soft halo.
        float air=texture2D(depthMap,st).r>.99999?.3:.6+.4*smoothstep(3.,45.,-p.z);
        color+=sunTint*shafts()*sunRays*air;
      }
      color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,.92);
      vec2 offset=st-.5;
      color*=1.039-.35*dot(offset,offset);
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      // Photographic response after ACES, in display-linear light: the
      // brightest tones desaturate before clipping like a film shoulder,
      // shadows lean cool and lift off pure black, highlights warm slightly.
      // Keep it mild so measured facade colours still match the references.
      float tone=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
      vec3 graded=mix(vec3(tone),gl_FragColor.rgb,1.-.3*smoothstep(.4,1.,tone));
      // Hot summer, slightly faded: sunlit tones run golden, shade stays
      // neutral-warm and blacks lift into a soft sepia like old prints.
      // Night keeps the earlier cool shade and neutral blacks, so the
      // sky stays blue and the lamps read warm against it.
      float sunlit=1.-night;
      graded*=mix(mix(vec3(.965,1.,1.05),vec3(1.015,.985,.94),sunlit),
        mix(vec3(1.03,1.,.955),vec3(1.11,1.,.8),sunlit),smoothstep(.04,.5,tone));
      gl_FragColor.rgb=graded*mix(.996,.99,sunlit)+mix(vec3(.0021,.0025,.0032),vec3(.009,.006,.002),sunlit);
      #include <colorspace_fragment>
    }`
  })
  post.add(new T.Mesh(quad,m))
  renderer.info.autoReset=false
  const render=(quality:number,darkness:number,wet:boolean,sun?:{dir:T.Vector3,color:T.Color,rays:number,glow?:number,disc?:number,air?:number,haze?:T.Color},prepare?:()=>void)=>{
    rain.value=wet
    night.value=darkness
    airDensity.value=sun?.air??0
    sunRays.value=0
    glow.value=sun?.glow??0
    disc.value=sun?.disc??0
    if(sun?.haze)horizon.value.copy(sun.haze)
    if(sun){sunDir.value.copy(sun.dir);sunTint.value.copy(sun.color).lerp(glare,.5)}
    if(sun&&sun.rays>0){
      // Keep beams while the sun is just outside the frame; they still
      // enter from the edge. Fade them out as the camera turns away.
      cam.updateMatrixWorld()
      cam.getWorldDirection(forward)
      const facing=forward.dot(sun.dir)
      sunPoint.copy(cam.position).addScaledVector(sun.dir,1000).project(cam)
      const reach=Math.max(Math.abs(sunPoint.x),Math.abs(sunPoint.y))
      const fade=Math.max(0,Math.min(1,(facing-.05)/.4))*Math.max(0,Math.min(1,(2.4-reach)/1.2))
      if(fade>0&&sunPoint.z<1){
        sunUV.value.set(sunPoint.x*.5+.5,sunPoint.y*.5+.5)
        // Glare near the sun reads warm white, not orange: pure sunset
        // orange over blue sky turns pink.
        sunTint.value.copy(sun.color).lerp(glare,.5)
        sunRays.value=sun.rays*fade
        raySteps.value=quality>1?28:18
      }
    }
    renderer.info.reset()
    if(!quality||!supported){renderer.render(scene,cam);prepare?.();return}
    renderer.getDrawingBufferSize(dims)
    target.setSize(dims.x,dims.y)
    renderer.setRenderTarget(target);renderer.render(scene,cam)
    // Compile with the same output colour space and tone mapping as the city.
    prepare?.()
    ao.setSize(dims.x,dims.y)
    renderer.setRenderTarget(ao);renderer.render(ambient,ortho)
    renderer.setRenderTarget(null);renderer.render(post,ortho)
  }
  // Compile for the same framebuffer as the first draw. Compiling the
  // scene for the screen would miss the linear HDR shader variants.
  render.warm=async(quality:number,shared:ReturnType<typeof streetRenderer>|undefined,ratio:()=>number,visibleOnly=false)=>{
    if(!quality||!supported)return warmScene(renderer,scene,cam,!shared||shared.coverScreen(),visibleOnly)
    try{
      target.setSize(48,48)
      renderer.setRenderTarget(ao)
      const ambientPass=renderer.compileAsync(ambient,ortho)
      renderer.setRenderTarget(null)
      await Promise.all([ambientPass,renderer.compileAsync(post,ortho)])
      renderer.setRenderTarget(target)
      const release=await warmScene(renderer,scene,cam,true,visibleOnly)
      // Touch both fullscreen pipelines while the street can still respond.
      dims.set(48,48)
      renderer.setRenderTarget(ao);renderer.render(ambient,ortho)
      renderer.setRenderTarget(null)
      const rect=renderer.getScissor(new T.Vector4()),test=renderer.getScissorTest()
      try{
        renderer.setScissor(0,0,1,1)
        renderer.setScissorTest(true)
        renderer.render(post,ortho)
      }finally{
        renderer.setScissor(rect)
        renderer.setScissorTest(test)
      }
      if(shared){
        // The one-pixel post pass invalidates the presented street frame.
        // Repaint before yielding and reserve the upcoming city resolution.
        shared.draw()
        dims.set(innerWidth,innerHeight).multiplyScalar(ratio()).floor()
      }else renderer.getDrawingBufferSize(dims)
      for(const buffer of [target,ao]){
        buffer.setSize(dims.x,dims.y)
        renderer.initRenderTarget(buffer)
      }
      await completeWarmup(renderer.getContext() as WebGL2RenderingContext)
      return release
    }finally{renderer.setRenderTarget(null)}
  }
  return render
}
