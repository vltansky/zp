import {fogLight,puddleMotion} from './streetWeather.ts'
import {trafficGlass} from './trafficGlass.ts'
import {headBeam} from './lampGlow.ts'
import {spillUniforms} from './streetSpill.ts'
import {handheldResolve} from './handheldResolve.ts'
import type {streetRenderer} from './streetRenderer.ts'
import {inSlices} from './startupWork.ts'
import {uniforms,warmScene,completeWarmup} from './warmScene.ts'
import {SmoothScreen} from './smoothScreen.ts'
import {device} from './deviceProfile.ts'
import type {HiddenDraws} from './hiddenDraws.ts'
import {bloomPyramid} from './bloomPyramid.ts'
import {mirroredWater} from './waterMirror.ts'
import {time,waterWaves} from './surface.ts'
import type {windowProbes} from './reflections.ts'
import {projection} from './windowLight.ts'
import {exhaustHeat} from './driveEffects.ts'
import {rainfall} from './wetness.ts'
import {neighborhoodResolve,temporalMode,pixelResolve,accumulate,fullscreenVertex as vertexShader,reprojection,shutter,temporalOptics,type TemporalFrame} from './temporalOptics.ts'
import {eyeAdaptation,eyeOpen,eyeSampler as eyeCode,exposeEye} from './eyeAdaptation.ts'
import {ATMOSPHERE_LUT_MAX} from './atmosphereLut.ts'
import {cloudLight} from './skyLighting.ts'
import {installSkyDome,skyDomeUniforms} from './skyDome.ts'
import * as T from 'three'
import {bodyPrimer} from './primeBody.ts'
const displayLook=`
  #include <tonemapping_fragment>
  // AgX and the shadow/highlight split run in CustomToneMapping (filmCurve.ts).
  // Keep only subtle daylight contrast and cloud-neutral balance here.
  float tone=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
  float daylight=1.-night;
  vec3 graded=mix(vec3(tone),gl_FragColor.rgb,1.-.12*smoothstep(.45,1.,tone));
  graded*=mix(vec3(1.),vec3(.97,1.,1.05),cloudLight*smoothstep(.04,.5,tone));
  graded=mix(graded,graded*graded*(3.-2.*graded),.20*daylight);
  gl_FragColor.rgb=graded*mix(1.01,1.11,daylight);
  #include <colorspace_fragment>
  // Triangular IGN dither (±0.5/255 in display-sRGB) breaks 8-bit sky and fog banding.
  float ditherU=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*2.-1.;
  float ditherT=sign(ditherU)*(1.-sqrt(max(0.,1.-abs(ditherU))));
  gl_FragColor.rgb+=ditherT*(.5/255.);
`
// Lamps are tiny and lose most of their light on the way down the pyramid, so
// the night share is large. The square keeps a bright dusk sky from hazing.
const haloShare=(darkness:number)=>.13+4.4*darkness**2
// Three's material dither is half a step of an 8-bit screen. In the linear HDR
// target the same half step is a fifth of a dark window's light: it drew dots
// over cars and glass. Keep it only where a material writes to the screen.
export function screenDither(){
  T.ShaderChunk.dithering_fragment=T.ShaderChunk.dithering_fragment.replace('#ifdef DITHERING','#if defined( DITHERING ) && defined( TONE_MAPPING )')
}
// One broken pixel would grow into a black block: the glow spreads it over
// every wider level. Bits, because a fast compiler drops comparisons with NaN.
const finite=`
  vec3 finite(vec3 c){
    uvec3 power=floatBitsToUint(c)&0x7f800000u;
    return any(equal(power,uvec3(0x7f800000u)))?vec3(0.):c;
  }`
// The half and quarter-size passes offset their samples from pixel to pixel to
// hide steps. Interleaved gradient noise needs a 3x3 average to vanish, and
// nothing here averages that much, so it stayed as a weave over dark glass and
// shaded walls. Four offsets in a 2x2 square cancel exactly under a filter
// whose weights per axis are (1-f)/2, 1/2, f/2: whatever f is, even and odd
// pixels weigh the same. Two bilinear taps per axis give those weights.
const squareStep='(mod(floor(gl_FragCoord.x),2.)+2.*mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.))*.25'
const squareTaps=`
    // Two taps per axis: xy is the lower one, zw the upper one.
    vec4 squareTaps(vec2 at){
      vec2 cell=floor(at)+.5,f=at-floor(at);
      return vec4(cell-(1.-f)/(1.5-f),cell+f/(.5+f));
    }`
// Upsample half-resolution contact occlusion along the local surface plane.
// Far-side silhouettes must never put a dark halo on the road. Each of four
// bilinear taps answers for the outer corner that it blends in.
const contactShade=`
    uniform sampler2D linearDepth;
    uniform bool useAo;
    ${squareTaps}
    vec4 filteredShade(vec3 p,vec3 normal){
      if(!useAo||-p.z>=92.||-p.z<=.8)return vec4(0.,0.,0.,1.);
      float tolerance=max(.018,-p.z*.002);
      // Shade pixel n was measured at city pixel 2n, even when the canvas is larger.
      vec2 at=(st*size+.5)*.5,cell=floor(at),f=at-cell,last=aoSize-1.;
      // Distance from the plane is linear in the position on screen.
      vec2 scale=vec2(invProjection[0].x,invProjection[1].y),across=normal.xy*scale*4./size;
      float ahead=dot(normal.xy,(1./size-1.)*scale+invProjection[3].xy)-normal.z,plane=dot(normal,p);
      vec4 tap=squareTaps(at),sum=vec4(0.);
      vec2 low=.75-.5*f,high=.25+.5*f;
      float weight=0.;
      for(int i=0;i<4;i++){
        vec2 axis=vec2(float(i%2),float(i/2));
        vec2 corner=clamp(cell+axis*2.-1.,vec2(0.),last);
        float z=texelFetch(linearDepth,ivec2(corner),0).r;
        vec2 share=mix(low,high,axis);
        float w=share.x*share.y*(1.-smoothstep(tolerance,4.*tolerance,abs(z*(ahead+dot(across,corner))-plane)));
        w*=1.-smoothstep(.17,.75,abs(z+p.z));
        vec4 near=texture2D(occlusion,mix(tap.xy,tap.zw,axis)/aoSize);
        sum+=w*vec4(near.rgb*near.rgb,near.a);
        weight+=w;
      }
      if(weight<.2){
        // Something thin: every corner lies elsewhere. Ask the four nearest.
        sum=vec4(0.,0.,0.,.015);weight=.015;
        vec2 base=floor(at-.5),blend=at-.5-base;
        for(int i=0;i<4;i++){
          vec2 axis=vec2(float(i%2),float(i/2)),texel=clamp(base+axis,vec2(0.),last),kernel=mix(1.-blend,blend,axis);
          float z=texelFetch(linearDepth,ivec2(texel),0).r;
          float w=kernel.x*kernel.y*(1.-smoothstep(tolerance,4.*tolerance,abs(z*(ahead+dot(across,texel))-plane)));
          w*=1.-smoothstep(.17,.75,abs(z+p.z));
          vec4 near=texelFetch(occlusion,ivec2(texel),0);
          sum+=w*vec4(near.rgb*near.rgb,near.a);
          weight+=w;
        }
      }
      return sum/weight;
    }
    // Contact shade takes sky light away; nearby surfaces give some of it back
    // in their own colour. The reflectance is a guess from the pixel's hue, and
    // the return never exceeds what the shade removed, so no wall can glow.
    // Contact shade belongs to the sky light, and direct sun fills most of it.
    // In linear HDR at 14:00 shaded plaster reaches .115 and sunlit paving .18,
    // sunlit plaster .3 and more. Dark sunlit asphalt reads .11: keep its shade.
    vec3 contactLight(vec4 pixel,vec4 shade,vec3 p,vec3 normal){
      const vec3 luma=vec3(.2126,.7152,.0722);
      float light=dot(pixel.rgb,luma),open=shade.a;
      float sunlit=.7*disc*(1.-night)*smoothstep(.11,.32,light);
      if(open<.995&&sunlit>0.){
        // The same channel holds the drifting cloud shadow, which does darken
        // direct sun. Take it out before the mix and put it back whole.
        float cloud=cloudShade>0.?1.-cloudCover(p,normal)*contactReach(p.z):1.;
        open=cloud*mix(min(1.,open/cloud),1.,sunlit);
      }
      vec3 kept=pixel.rgb*open;
      if(open>.995||pixel.a<.99||pixel.a>1.94)return kept;
      vec3 back=shade.rgb*(.45*pixel.rgb/max(max(pixel.r,max(pixel.g,pixel.b)),.001));
      float limit=.6*light*(1.-open);
      return kept+back*min(1.,limit/max(dot(back,luma),1e-5));
    }
`
// The shade pass lays these shadows, and the composite tells them from contact
// shade. Both need eyeWorld and sunDir.
const cloudShadow=`
    uniform vec2 cloudDrift;
    uniform float cloudShade;
    float contactReach(float z){return smoothstep(.8,1.8,-z)*(1.-smoothstep(32.,92.,-z));}
    float cloudCover(vec3 p,vec3 n){
      vec3 site=(eyeWorld*vec4(p,1.)).xyz;
      vec2 uv=(site.xz-site.y*sunDir.xz/max(.25,sunDir.y)-cloudDrift)/256.;
      // Three soft ridges with different bearings. Integer frequencies
      // keep the animation continuous across the 256 second clock wrap.
      vec3 q=abs(2.*fract(uv.x*vec3(2.,-1.,5.)+uv.y*vec3(1.,3.,-3.))-1.);
      float bank=dot(q*q*(3.-2.*q),vec3(.48,.34,.18));
      float facing=dot(mat3(eyeWorld)*n,sunDir);
      return cloudShade*smoothstep(.48,.81,bank)*smoothstep(-.12,.55,facing);
    }
`
// Reuse the scene depth. A small sample radius keeps window recesses and
// stair treads grounded without darkening the far side of a street.
export function optics(renderer:T.WebGLRenderer,cam:T.PerspectiveCamera,scene:T.Scene,road:ReturnType<typeof windowProbes>['road'],trial=false,qa=false){
  screenDither()
  installSkyDome(renderer)
  const supported=renderer.extensions.has('EXT_color_buffer_float')
  // Keep subpixel wires visible on desktop while staying under Apple Silicon's
  // 32 B/px TBDR tile cap (2x RGBA16F + 2x depth = 24 B/px). Phones skip MSAA.
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,samples:device.mobile?0:2,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  const screen=new SmoothScreen(renderer,device.antialias)
  const night={value:0},rain={value:false}
  const eye=supported&&eyeOpen(device.mobile,qa)?eyeAdaptation(target.texture):null
  const eyeUniforms=eye?.uniforms??{},eyeSampler=eye?eyeCode:'',adapt=eye?exposeEye:''
  const sunUV={value:new T.Vector2()},sunTint={value:new T.Color()},sunRays={value:0},raySteps={value:18}
  const airDensity={value:0},horizon={value:new T.Color()},sunDir={value:new T.Vector3()},glow={value:0},disc={value:0}
  const fallbackLut=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1,T.RGBAFormat,T.UnsignedByteType)
  fallbackLut.needsUpdate=true
  const atmosphereLut={value:fallbackLut}
  const sunPoint=new T.Vector3(),forward=new T.Vector3(),glare=new T.Color(1,.93,.78)
  const dims=new T.Vector2(),shownSize=new T.Vector2(),aoSize=new T.Vector2()
  const post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const quad=new T.PlaneGeometry(2,2)
  const temporal=temporalOptics(cam),useHistory={value:false}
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
  // Half-res linear depth (-p.z, clamped to 65504 for sky) shared by half-res
  // SSAO and quarter-res shafts so neither fetches full-res depth. Sixteen bits
  // step 4 mm at 5 m, a quarter of a row on a sharp screen: the shade then took
  // flat asphalt for ridges and drew stripes across it. Hence 32.
  // Phones skip both passes and never allocate or compile them.
  const linearDepth=device.mobile?null:new T.WebGLRenderTarget(1,1,{
    format:T.RedFormat,type:renderer.extensions.has('EXT_color_buffer_float')?T.FloatType:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false
  })
  const linearDepthScene=linearDepth?new T.Scene():null
  if(linearDepthScene)linearDepthScene.add(new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{depthMap:depthUniforms.depthMap,invProjection:depthUniforms.invProjection},
    depthTest:false,depthWrite:false,vertexShader,
    fragmentShader:`
    uniform sampler2D depthMap;
    uniform mat4 invProjection;
    varying vec2 st;
    void main(){
      // The centre of a half-size pixel is a corner between four full ones.
      // Name the pixel, or rounding takes another row from line to line and the
      // shade pass sees ridges on a flat road.
      float raw=texelFetch(depthMap,ivec2(gl_FragCoord.xy)*2,0).r;
      float d=raw*2.-1.;
      float z=raw>.99999?65504.:min(65504.,-invProjection[3].z/max(invProjection[2].w*d+invProjection[3].w,1e-7));
      gl_FragColor=vec4(z,0.,0.,1.);
    }`
  })))
  const scatterFog={value:0},driverLight={value:0},ripples={value:false}
  // Quarter-res RG8 light shafts. Red stores sunlight, green stores the
  // fog around headlamps. Both use the same half-resolution linear
  // depth. The square root spends the eight bits on the faint far glow.
  const shaftTarget=device.mobile?null:new T.WebGLRenderTarget(1,1,{
    format:T.RGFormat,type:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false
  })
  const shaftScene=shaftTarget&&linearDepth?new T.Scene():null
  if(shaftScene&&linearDepth)shaftScene.add(new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{linearDepth:{value:linearDepth.texture},size:{value:dims},sunUV,raySteps,sunRays,
      ...spillUniforms,scatterFog,driverLight,driverAt:headBeam.origin,driverAim:headBeam.aim,
      eyeWorld:{value:cam.matrixWorld},invProjection:{value:cam.projectionMatrixInverse}},
    depthTest:false,depthWrite:false,vertexShader,
    fragmentShader:`
    uniform sampler2D linearDepth;
    uniform vec2 size;
    uniform vec2 sunUV;
    uniform int raySteps;
    uniform float sunRays;
    uniform mat4 eyeWorld,invProjection;
    varying vec2 st;
    ${fogLight}
    float sunlight(){
      float steps=max(float(raySteps),1.);
      vec2 delta=(sunUV-st)/steps;
      float away=length((sunUV-st)*vec2(size.x/size.y,1.));
      float jitter=${squareStep}+.125;
      vec2 uv=st+delta*jitter;
      // A distant roof can shade the far end of the column while leaving
      // air near the eye in sunlight. Limit sky paths to the local haze.
      float path=min(125.,texture2D(linearDepth,st).r);
      // Share of open sky on the way to the sun, mostly close to it. The sum
      // of glow along the way gave every pixel the glow of the sun itself: a
      // milky sheet four times brighter than a shaded wall, in a third of all
      // directions at eight in the morning.
      float weight=1.,open=0.,total=0.,nearer=exp(6.*away/steps);
      for(int i=0;i<32;i++){
        if(i>=raySteps)break;
        if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){
          float blocker=texture2D(linearDepth,uv).r;
          float clear=smoothstep(650.,1500.,blocker);
          float gap=smoothstep(2.,42.,blocker-path);
          open+=weight*mix(.22*gap,1.,clear);
        }
        total+=weight;
        weight*=nearer;
        uv+=delta;
      }
      // Clear air and a clean lens scatter little light far from the sun.
      // Keep the bright core tight and reveal shafts through gaps in foliage.
      float light=.89*exp(-14.*away)+.105*exp(-4.*away);
      return sqrt(light*open/total);
    }
    void main(){
      float veil=0.;
      if(scatterFog>0.){
        float depth=texture2D(linearDepth,st).r;
        vec2 xy=(st*2.-1.)*vec2(invProjection[0].x,invProjection[1].y)+invProjection[3].xy;
        veil=inFog(mat3(eyeWorld)*vec3(xy,-1.)*depth);
      }
      gl_FragColor=vec4(sunRays>.001?sunlight():0.,sqrt(veil),0.,1.);
    }`
  })))
  // Four bytes per pixel, no additional depth buffer or multisampling. Alpha
  // holds the open share, RGB the light returned by whatever closes the rest.
  // Phones never draw this pass.
  const ao=new T.WebGLRenderTarget(1,1,{format:device.mobile?T.RedFormat:T.RGBAFormat,depthBuffer:false,
    ...(device.mobile?{}:{minFilter:T.LinearFilter,magFilter:T.LinearFilter})})
  const aoSteps={value:14}
  // A single field moves in world space across roofs, walls and roads.
  // Reuse the half-resolution shade pass and its depth-aware upsample.
  const cloudDrift={value:new T.Vector2()},cloudShade={value:0}
  const ambient=new T.Scene()
  if(linearDepth)ambient.add(new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{linearDepth:{value:linearDepth.texture},size:{value:dims},invProjection:{value:cam.projectionMatrixInverse},image:{value:target.texture},aoSteps,cloudDrift,cloudShade,sunDir,eyeWorld:{value:cam.matrixWorld}},
    depthTest:false,depthWrite:false,vertexShader,
    fragmentShader:`
    uniform sampler2D image,linearDepth;
    uniform vec2 size;
    uniform mat4 invProjection;
    uniform int aoSteps;
    uniform mat4 eyeWorld;
    uniform vec3 sunDir;
    ${cloudShadow}
    varying vec2 st;
    vec3 linearPoint(vec2 uv){
      // Place the point where its depth was read, so a plane stays a plane.
      vec2 cell=floor(uv*vec2(textureSize(linearDepth,0)));
      float z=texelFetch(linearDepth,ivec2(cell),0).r;
      uv=(cell*2.+.5)/size;
      vec2 xy=((uv*2.-1.)*vec2(invProjection[0].x,invProjection[1].y)+invProjection[3].xy)*z;
      return vec3(xy,-z);
    }
    vec4 shade(vec3 p){
      vec3 nor=normalize(cross(dFdx(p),dFdy(p)));
      float fall=contactReach(p.z);
      if(fall<=0.)return vec4(0.,0.,0.,1.);
      // The cap covers the same patch of the scene on a sharper screen.
      vec2 radius=min(max(52.,size.y*.06),size.y*.60/max(-p.z,.3))/size;
      float turnBy=${squareStep},base=turnBy*6.2831853;
      float ao=0.,most=0.,steps=max(float(aoSteps),1.);
      vec2 nearest=st,spoke=vec2(cos(base),sin(base));
      // Turn the ray by the golden angle without a sine per tap.
      const mat2 turn=mat2(${Math.cos(2.39996).toFixed(7)},${Math.sin(2.39996).toFixed(7)},${(-Math.sin(2.39996)).toFixed(7)},${Math.cos(2.39996).toFixed(7)});
      for(int n=0;n<14;n++){
        if(n>=aoSteps)break;
        float dist=(.625+float(n)+turnBy)/steps;
        vec2 uv=st+radius*spoke*dist;
        spoke=turn*spoke;
        if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
        vec3 ray=linearPoint(uv)-p;
        float l=length(ray);
        float block=max(0.,dot(ray,nor)/max(.001,l)-.12)*(1.-smoothstep(.04,1.35,l));
        ao+=block;
        if(block>most){most=block;nearest=uv;}
      }
      float closed=min(.62,ao*(.148*14./steps))*fall;
      float open=1.-closed;
      if(cloudShade>0.)open*=1.-cloudCover(p,nor)*fall;
      if(closed<=0.)return vec4(0.,0.,0.,open);
      // Read this frame's light once, at the ray that closes the most sky. The
      // upsample blends neighbours with other rays. Water and wet film hold a
      // reflection for the eye, not light for the wall beside them.
      vec4 hit=texelFetch(image,ivec2(nearest*size),0);
      if(hit.a<.99||hit.a>1.94)hit=vec4(0.);
      // A square root spends the eight bits on dim light.
      return vec4(sqrt(min(hit.rgb,vec3(2.))*closed),open);
    }
    void main(){gl_FragColor=shade(linearPoint(st));}`
  })))
  // Threshold once in linear HDR. Wide highlights now reuse a quarter-size
  // texture instead of fetching eight full-resolution neighbours per pixel.
  // Packed R11F_G11F_B10F halves VRAM and bandwidth vs RGBA16F when supported.
  const bloomTarget=new T.WebGLRenderTarget(1,1,{
    ...(supported?{format:T.RGBFormat,type:T.UnsignedInt101111Type}:{type:T.HalfFloatType}),
    depthBuffer:false
  })
  const bloomScene=new T.Scene(),doBloom={value:false},useAo={value:true},useSmooth={value:true},sharpness={value:0},halo=bloomPyramid(bloomTarget)
  bloomScene.add(new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{image:{value:target.texture},size:{value:dims}},depthTest:false,depthWrite:false,vertexShader,
    fragmentShader:`
    uniform sampler2D image;
    uniform vec2 size;
    varying vec2 st;
    ${finite}
    vec3 highlights(vec2 uv){
      vec3 rgb=finite(texture2D(image,uv).rgb);
      float brightness=max(rgb.r,max(rgb.g,rgb.b));
      return rgb*min(1.,6./max(brightness,.001))*smoothstep(1.1,2.4,brightness);
    }
    void main(){
      vec2 offset=1.35/size;
      vec3 color=highlights(st+offset)+highlights(st-offset)
        +highlights(st+vec2(offset.x,-offset.y))+highlights(st+vec2(-offset.x,offset.y));
      gl_FragColor=vec4(color*.25,1.);
    }`
  })))
  const current=trial&&!device.mobile&&supported?new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}):null
  const gather=new T.Scene()
  if(current)gather.add(new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{...depthUniforms,...temporal.uniforms,current:{value:current.texture}},
    depthTest:false,depthWrite:false,vertexShader,
    fragmentShader:`${depthShader}${reprojection}${neighborhoodResolve}`
  })))
  const plume={value:new T.Vector4(0,0,0,0)}
  const m=new T.ShaderMaterial({
    uniforms:{...road,...trafficGlass,scatterFog,ripples,rain,rainfall,plume,linearDepth:{value:linearDepth?linearDepth.texture:fallbackLut},waterTime:time,waves:{value:waterWaves},waterProjection:{value:cam.projectionMatrix},eyeWorld:{value:cam.matrixWorld},night,cloudLight,sunTint,sunRays,airDensity,horizon,sunDir,glow,disc,atmosphereLut,image:{value:target.texture},...depthUniforms,occlusion:{value:ao.texture},aoSize:{value:aoSize},bloomMap:{value:bloomTarget.texture},shaftMap:{value:shaftTarget?shaftTarget.texture:fallbackLut},doBloom,useAo,useSmooth,sharpness,cloudDrift,cloudShade,useHistory,...temporal.uniforms,...eyeUniforms},
    depthTest:false,depthWrite:false,
    vertexShader,
    fragmentShader:`
    ${eyeSampler}
    uniform bool rain;
    uniform float rainfall;
    uniform bool ripples;
    uniform float scatterFog;
    uniform vec4 plume;
    uniform mat4 eyeWorld;
    uniform samplerCube streetSky,lastSky;
    uniform vec3 streetCenter,lastCenter;
    uniform float streetMix,streetReady;
    ${projection}
    uniform float night,cloudLight;
    uniform vec3 sunTint;
    uniform float sunRays;
    uniform vec3 horizon,sunDir;
    uniform float glow,disc,airDensity;
    uniform sampler2D image,occlusion,bloomMap,shaftMap,atmosphereLut;
    uniform vec2 aoSize;
    uniform bool doBloom,useHistory,useSmooth;
    ${depthShader}
    ${mirroredWater}
    ${reprojection}
    ${accumulate}
    ${handheldResolve}
    ${device.mobile?squareTaps:pixelResolve+cloudShadow+contactShade}
    // Beams march with four offsets in a 2x2 square; average exactly those.
    float shafts(){
      vec2 grid=vec2(textureSize(shaftMap,0)),at=st*grid,f=at-floor(at);
      vec4 tap=squareTaps(at)/grid.xyxy;
      vec2 low=.75-.5*f,high=.25+.5*f;
      return low.y*(low.x*texture2D(shaftMap,tap.xy).r+high.x*texture2D(shaftMap,tap.zy).r)
        +high.y*(low.x*texture2D(shaftMap,tap.xw).r+high.x*texture2D(shaftMap,tap.zw).r);
    }
    vec3 bloom(){
      // The halo adds light, so the day factor is lower than the glow alone
      // would need. An evenly bright wall keeps the calibrated April level.
      return texture2D(bloomMap,st).rgb*mix(.034,.098,night);
    }
    // Sample the precomputed 256x64 directional atmosphere LUT (azimuth relative
    // to sun x elevation). Replaces per-pixel Rayleigh/Mie/horizon math with 1 tap.
    vec4 sampleAtmosphere(vec3 ray){
      vec2 sunXZ=sunDir.xz;
      float sunLen=length(sunXZ);
      vec2 rayXZ=ray.xz;
      float rayLen=length(rayXZ);
      float cosAz=sunLen>.0001&&rayLen>.0001?clamp(dot(rayXZ/rayLen,sunXZ/sunLen),-1.,1.):0.;
      float u=cosAz*.5+.5;
      float v=sqrt(clamp(max(ray.y,0.),0.,1.));
      return texture2D(atmosphereLut,vec2(u,v));
    }
    // Recolour part of the existing exponential fog instead of applying
    // a second veil. Warmer golden haze toward the sun and cooler blue-slate
    // haze away from the sun share the scene's visibility range.
    vec3 aerialLight(vec3 color,vec3 p){
      float opticalDepth=max(0.,length(p)-18.)*airDensity;
      vec3 ray=normalize(mat3(eyeWorld)*p);
      float scatter=1.-exp(-opticalDepth*opticalDepth);
      vec3 tint=sampleAtmosphere(ray).rgb*${ATMOSPHERE_LUT_MAX.toFixed(1)};
      return max(vec3(0.),color+(tint-horizon)*(.55*scatter));
    }
    ${device.mobile?'':puddleMotion}
    ${finite}
    void main(){
      vec4 pixel=texture2D(image,st);
      float depth=texture2D(depthMap,st).r;
      vec3 p=point(st);
      // Keep the main colour fetch independent of depth. Only pixels
      // inside the hot plume resample RGB, preserving surface coverage.
      ${device.mobile?'':`
      if(plume.w>0.&&-p.z>plume.z){
        vec2 d=(st-plume.xy)*plume.z/vec2(waterProjection[0][0],waterProjection[1][1]);
        float r=dot(d*d,vec2(60.,40.));
        if(r<1.){
          float swirl=sin(d.y*79.-waterTime*14.+sin(d.x*37.+waterTime*5.));
          float dx=.009*swirl*(1.-r)*(1.-r)*plume.w/plume.z;
          pixel.rgb=textureLod(image,st+vec2(dx,0.),0.).rgb;
        }
      }`}
      pixel.rgb=finite(pixel.rgb);
      vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
      vec3 lo=pixel.rgb,hi=pixel.rgb;
      ${device.mobile?'vec3 color=useSmooth?smoothCorners(pixel.rgb):pixel.rgb;':`
      pixel.rgb=resolvePixel(pixel.rgb,lo,hi);
      if(useSmooth)pixel.rgb=smoothCorners(pixel.rgb);
      vec3 color=contactLight(pixel,filteredShade(p,normal),p,normal);`}
      if(pixel.a>1.94)color=waterMirror(p,color);
      if(rain&&streetReady>.5&&pixel.a<.99&&-p.z<75.){
        vec3 pos=(eyeWorld*vec4(p,1.)).xyz;
        vec3 ray=mat3(eyeWorld)*reflect(normalize(p),normal);
        // Falling drops and aggregate tilt the film. Near the horizon that
        // draws facades and lamps out into the long streaks of a wet street.
        float gloss=1.-pixel.a;
        float drops=min(1.,rainfall);
        // Wet aggregate scatters the image. As the last rings die away,
        // standing water resolves nearby facades and individual lights.
        float smoothFilm=smoothstep(.45,1.,gloss);
        float mip=mix(1.85,.48+.45*drops,smoothFilm);
        if(drops>0.){
          vec2 tilt=textureLod(waves,pos.xz*.31+vec2(.05,-.04)*waterTime,clamp(log2(-p.z*.3),0.,6.)).rg-.5;
          tilt*=drops;
          ray=normalize(ray+vec3(tilt.x,0.,tilt.y)*mix(.34,.09,gloss));
          // After dark a film tilted towards the eye also lifts the ray, which
          // stretches each lamp, tail light and lit wall into a streak under itself.
          ray.y+=night*dot(tilt,ray.xz)/max(.01,length(ray.xz))*mix(.95,.48,gloss);
        }
        ${device.mobile?'':`
        if(ripples&&smoothFilm>.05&&-p.z<15.){
          vec2 slope=wheelWake(pos);
          if(drops>0.)slope+=rainRing(pos.xz,waterTime)*drops*.17;
          ray=normalize(ray+vec3(slope.x,0.,slope.y)*smoothFilm*(1.-smoothstep(7.,15.,-p.z)));
        }`}
        ray.y=abs(ray.y);
        vec3 street=textureLod(streetSky,streetRay(pos-streetCenter,ray),mip).rgb;
        if(streetMix<1.)street=mix(textureLod(lastSky,streetRay(pos-lastCenter,ray),mip).rgb,street,streetMix);
        // The probe still sees the clear panorama. Clouds have no blue to mirror.
        street=mix(street,vec3(dot(street,vec3(.2126,.7152,.0722))),cloudLight*clamp(2.*(street.b-street.r)/max(street.b,.001),0.,1.));
        ${device.mobile?'':`
        // Lightweight 6-tap SSR for standing puddles: mirrors nearby facades and brake/headlights.
        if(ripples&&smoothFilm>.38&&-p.z<36.){
          vec3 vr=reflect(normalize(p),normal);
          vec4 rc=waterProjection*vec4(p+vr*22.,1.);
          if(rc.w>.1){
            vec2 rd=rc.xy/rc.w*.5+.5-st;
            for(int s=1;s<=6;s++){
              vec2 ruv=st+rd*(float(s)/6.);
              if(any(lessThan(ruv,vec2(.01)))||any(greaterThan(ruv,vec2(.99))))break;
              vec3 rq=point(ruv);
              float travel=1./mix(-1./p.z,1./rc.w,float(s)/6.);
              float gap=travel+rq.z;
              if(gap>0.&&gap<max(1.8,travel*.18)&&-rq.z>-p.z+.25){
                vec4 hitC=texture2D(image,ruv);
                if(hitC.a>.95){
                  float ssrW=(smoothFilm-.38)*1.6*(1.-smoothstep(18.,36.,-p.z));
                  street=mix(street,min(hitC.rgb,vec3(2.4)),clamp(ssrW*.68,0.,.72));
                }
                break;
              }
            }
          }
        }`}
        float edge=1.-clamp(dot(-normalize(p),normal),0.,1.);
        float fresnel=mix(.055+.088*smoothFilm,1.,pow(edge,4.3));
        float coverage=gloss*mix(1.,1.42,night)*(1.-smoothstep(45.,92.,-p.z));
        color=mix(color,street,min(1.,fresnel*coverage));
      }
      // A town at night has no black ground: haze returns a little of its light.
      // Only the deepest tones rise, so pools, lamps and windows keep contrast.
      if(night>0.&&depth<.9999998&&pixel.a<1.94){
        float deep=dot(color,vec3(.2126,.7152,.0722))/.04;
        deep=1.+deep*deep;
        color*=1.+vec3(1.25,.95,.65)*(night*night*(1.-smoothstep(120.,300.,-p.z))/(deep*deep));
      }
      // Sky haze and sun disc are rendered directly in BackgroundCubeMaterial (skyDome.ts)
      // so low matches medium/high and thin trolley wires blend over the hazed sky.
      if(depth<=.9999998&&airDensity>0.&&-p.z>18.&&pixel.a<1.94)color=aerialLight(color,p);
      if(scatterFog>0.){
        float veil=texture2D(shaftMap,st).g;
        color+=vec3(1.,.88,.68)*veil*veil;
      }
      if(doBloom)color+=bloom();
      if(sunRays>.001){
        // Single-scattering approximation. Integrate extinction up to the
        // visible surface, keeping a small lens halo even at close range.
        float distanceInAir=min(length(p),125.);
        float extinction=.026+min(.024,airDensity*6.);
        float air=depth>.9999998?.3:.08+.92*(1.-exp(-extinction*distanceInAir));
        float shaft=shafts();
        color+=sunTint*(shaft*shaft)*sunRays*air*1.45;
      }
      color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,mix(1.06,1.,night));
      vec2 offset=st-.5;
      color*=1.045-.40*dot(offset,offset);
      if(useHistory) {gl_FragColor=${current?'vec4(color,1.)':'accumulateHDR(color,p,depth,pixel.a,lo,hi)'};return;}
      gl_FragColor=vec4(color,1.);
      ${adapt}
      ${displayLook}
    }`
  })
  post.add(new T.Mesh(quad,m))
  const display=new T.Scene()
  display.add(new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{...depthUniforms,...temporal.uniforms,night,cloudLight,...eyeUniforms},depthTest:false,depthWrite:false,vertexShader,
    fragmentShader:`
    uniform float night,cloudLight;
    ${eyeSampler}
    ${depthShader}
    ${reprojection}
    ${shutter}
    void main(){
      ${current?`
      vec3 casC=texture2D(resolved,st).rgb;
      vec2 casDx=vec2(max(abs(dFdx(st.x)),1e-5),0.);
      vec2 casDy=vec2(0.,max(abs(dFdy(st.y)),1e-5));
      vec3 casN=texture2D(resolved,st+casDy).rgb;
      vec3 casS=texture2D(resolved,st-casDy).rgb;
      vec3 casE=texture2D(resolved,st+casDx).rgb;
      vec3 casW=texture2D(resolved,st-casDx).rgb;
      vec3 casMin=min(casC,min(min(casN,casS),min(casE,casW)));
      vec3 casMax=max(casC,max(max(casN,casS),max(casE,casW)));
      vec3 casAvg=(casN+casS+casE+casW)*.25;
      gl_FragColor=vec4(clamp(casC+(casC-casAvg)*.52,casMin,casMax),1.);`:`gl_FragColor=vec4(expose(point(st),texture2D(depthMap,st).r),1.);`}
      ${adapt}
      ${displayLook}
    }`
  })))
  // High-DPI Retina buffers (>=1.5x), TAA, and reduced-quality mode skip 2x
  // MSAA on the HalfFloat scene target; keep 2x MSAA at 1x without TAA.
  const sampleCount=(temporal:boolean,reduced:boolean)=>device.mobile||temporal||reduced||renderer.getPixelRatio()>=1.5?0:2
  // Cache last applied target sizes so steady frames skip redundant
  // WebGLRenderTarget.setSize calls; invalidated on MSAA switches and warm().
  let lastTargetW=0,lastTargetH=0,lastCurrentW=0,lastCurrentH=0
  let lastDepthW=0,lastDepthH=0,lastAoW=0,lastAoH=0,lastShaftW=0,lastShaftH=0,lastBloomW=0,lastBloomH=0
  function resizeTarget(w:number,h:number){
    if(w===lastTargetW&&h===lastTargetH)return
    lastTargetW=w;lastTargetH=h
    target.setSize(w,h)
  }
  function resizeCurrent(w:number,h:number){
    if(!current||(w===lastCurrentW&&h===lastCurrentH))return
    lastCurrentW=w;lastCurrentH=h
    current.setSize(w,h)
  }
  function setSamples(count:number){
    if(target.samples===count)return
    target.dispose()
    target.samples=count
    lastTargetW=0;lastTargetH=0
  }
  function releaseTargets(){
    if(lastTargetW>1||lastTargetH>1)resizeTarget(1,1)
    if(lastCurrentW>1||lastCurrentH>1)resizeCurrent(1,1)
    if(lastDepthW>1||lastDepthH>1){linearDepth?.setSize(1,1);lastDepthW=lastDepthH=1}
    if(lastAoW>1||lastAoH>1){ao.setSize(1,1);lastAoW=lastAoH=1}
    if(lastShaftW>1||lastShaftH>1){shaftTarget?.setSize(1,1);lastShaftW=lastShaftH=1}
    if(lastBloomW>1||lastBloomH>1){bloomTarget.setSize(1,1);halo.resize();lastBloomW=lastBloomH=1}
  }
  // Half-rate eye adaptation scheduler (quarter-rate in reduced mode):
  // accumulates dt across skipped frames so exposure decay stays identical.
  let eyeCut:number|undefined,eyeHigh:boolean|undefined,eyeDt=0,eyeWait=0
  // Only allocate/resize auxiliary post targets when their pass is actually active,
  // avoiding multi-FBO driver stalls whenever FrameBudget scales resolution in reduced mode.
  function resizePost(needAo=true,needShafts=true){
    const w=dims.x,h=dims.y,bloom=doBloom.value
    const halfW=Math.ceil(w*.5),halfH=Math.ceil(h*.5)
    const qW=Math.ceil(w*.25),qH=Math.ceil(h*.25)
    aoSize.set(halfW,halfH)
    if(!device.mobile){
      if((needAo||needShafts)&&(halfW!==lastDepthW||halfH!==lastDepthH)){
        linearDepth?.setSize(halfW,halfH)
        lastDepthW=halfW;lastDepthH=halfH
      }
      if(needAo&&(halfW!==lastAoW||halfH!==lastAoH)){
        ao.setSize(halfW,halfH)
        lastAoW=halfW;lastAoH=halfH
      }
      if(needShafts&&(qW!==lastShaftW||qH!==lastShaftH)){
        shaftTarget?.setSize(qW,qH)
        lastShaftW=qW;lastShaftH=qH
      }
    }
    if(bloom&&(qW!==lastBloomW||qH!==lastBloomH)){
      bloomTarget.setSize(qW,qH);halo.resize()
      lastBloomW=qW;lastBloomH=qH
    }
  }
  // Leave out what the houses hide. From above the whole city shows.
  const drawScene=()=>renderer.render(scene,cam)
  // Two samples when the budget has already cut the preset: the low preset
  // gets there only because the machine cannot hold its frame rate.
  const drawScreen=(reduced:boolean)=>screen.render(scene,cam,reduced?2:4)
  const city=(frame:TemporalFrame|undefined,draw:()=>void)=>{
    const hidden=frame&&!frame.high?render.hidden:undefined
    hidden?.begin(cam,frame?.cut??0)
    try{render.drawCity(draw)}finally{hidden?.end()}
  }
  // Medium quality draws straight to the screen until the car first moves.
  // Build the two passes of the shutter in the background, never mid-drive.
  let rolling=false,shutterReady=false,shutterAsked=false
  function prepareShutter(){
    if(shutterAsked||device.mobile||!supported)return
    shutterAsked=true
    const prev=renderer.getRenderTarget()
    const buffer=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
    renderer.setRenderTarget(buffer)
    const passes=[renderer.compileAsync(post,ortho)]
    renderer.setRenderTarget(null)
    passes.push(renderer.compileAsync(display,ortho))
    renderer.setRenderTarget(prev)
    // Without them the street simply stays sharp.
    void Promise.all(passes).then(()=>{shutterReady=true},()=>{}).finally(()=>buffer.dispose())
  }
  renderer.info.autoReset=false
  const render=(quality:number,darkness:number,wet:boolean,sun?:{dir:T.Vector3,color:T.Color,rays:number,cloudTime?:number,mist?:number,glow?:number,disc?:number,air?:number,stops?:number,haze?:T.Color,lut?:T.DataTexture},prepare?:()=>void,frame?:TemporalFrame)=>{
    const detail=quality>0&&!device.mobile&&!frame?.reduced&&!frame?.high
    ripples.value=detail&&wet
    driverLight.value=detail&&performance.now()-headBeam.stamp<250?headBeam.power.value:0
    scatterFog.value=detail&&(driverLight.value>0||spillUniforms.beamSources.value[0].w>0)?sun?.mist??0:0
    rain.value=wet
    night.value=darkness
    airDensity.value=sun?.air??0
    sunRays.value=0
    glow.value=sun?.glow??0
    disc.value=sun?.disc??0
    cloudShade.value=quality>1&&!frame?.reduced&&!device.mobile ? .135*disc.value*(1-darkness):0
    if(cloudShade.value){
      const t=sun?.cloudTime??0
      cloudDrift.value.set(37-5*t,11+3*t)
    }
    if(sun?.lut)atmosphereLut.value=sun.lut
    if(sun?.haze)horizon.value.copy(sun.haze)
    // Glare near the sun reads warm white, not orange: pure sunset
    // orange over blue sky turns pink.
    if(sun){sunDir.value.copy(sun.dir);sunTint.value.copy(sun.color).lerp(glare,.5)}
    skyDomeUniforms.skyAtmosphereLut.value=atmosphereLut.value
    skyDomeUniforms.skySunDir.value.copy(sunDir.value)
    skyDomeUniforms.skySunTint.value.copy(sunTint.value)
    skyDomeUniforms.skyGlow.value=glow.value
    skyDomeUniforms.skyDisc.value=disc.value
    skyDomeUniforms.skyNight.value=night.value
    skyDomeUniforms.skyHazeOn.value=sun&&(horizon.value.r>0||horizon.value.g>0||horizon.value.b>0)?1:0
    if(!device.mobile&&sun&&sun.rays>0){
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
        sunRays.value=sun.rays*fade
        raySteps.value=quality>1?28:18
      }
    }
    renderer.info.reset()
    if(!quality||!supported){releaseTargets();temporal.reset();eye?.reset();eyeCut=undefined;eyeHigh=undefined;eyeDt=0;eyeWait=0;city(frame,()=>drawScreen(!!frame?.reduced));prepare?.();return}
    screen.release()
    if(render.internal)dims.copy(render.internal)
    else renderer.getDrawingBufferSize(dims)
    // Keep the buffer through a stop at the lights, and release it on foot.
    if(frame?.rush===undefined)rolling=false
    else if(frame.rush>0)rolling=true
    if(frame?.rush!==undefined&&quality===1&&!frame.reduced)prepareShutter()
    const mode=temporalMode(quality,device.mobile,frame?.reduced??true,trial,frame?.seated,rolling&&shutterReady&&!frame?.high)
    const active=mode!=='off'&&!!frame,only=mode==='shutter'
    resizeCurrent(active?dims.x:1,active?dims.y:1)
    useHistory.value=active
    doBloom.value=!device.mobile&&!frame?.reduced
    aoSteps.value=quality>1?14:10
    const samples=sampleCount(active&&!only,!!frame?.reduced)
    setSamples(samples)
    // Keep edge smoothing on whenever neither MSAA nor TAA is active (all
    // phones and desktop reduced mode) so railings and cornices never break into dots.
    useSmooth.value=device.mobile||(samples===0&&!active)
    // Sharpen in step with the stretch to the physical screen, full at .6.
    // getSize returns three's own copy, so this never forces a layout.
    const shown=dims.x/Math.max(1,renderer.getSize(shownSize).x*devicePixelRatio)
    sharpness.value=.34*Math.max(0,Math.min(1,(1-shown)/.4))
    const needAo=!device.mobile&&!frame?.high&&!frame?.reduced
    const needShafts=!device.mobile&&(sunRays.value>.001||scatterFog.value>0)
    resizeTarget(dims.x,dims.y)
    resizePost(needAo,needShafts)
    const resolved=active?temporal.begin(dims,frame,only):null
    if(!active)temporal.reset()
    try{
      renderer.setRenderTarget(target);city(frame,drawScene)
      // Compile with the same output colour space and tone mapping as the city.
      prepare?.()
      useAo.value=needAo
      if(linearDepth&&linearDepthScene&&(needAo||needShafts)){
        renderer.setRenderTarget(linearDepth);renderer.render(linearDepthScene,ortho)
      }
      if(needAo){
        renderer.setRenderTarget(ao)
        renderer.render(ambient,ortho)
      }
      if(shaftTarget&&shaftScene&&needShafts){
        renderer.setRenderTarget(shaftTarget);renderer.render(shaftScene,ortho)
      }
      if(doBloom.value){
        renderer.setRenderTarget(bloomTarget);renderer.render(bloomScene,ortho)
        halo.render(renderer,haloShare(darkness),darkness<.05?2:4)
      }
      if(eye){
        const cut=frame?.cut??0,high=!!frame?.high
        eyeDt+=frame?.seconds??0
        if(eyeCut!==cut||eyeHigh!==high||eyeWait<=0){
          eye.render(renderer,ortho,eye.begin(cut,eyeDt,darkness,sun?.stops,high))
          eyeCut=cut;eyeHigh=high;eyeDt=0;eyeWait=frame?.reduced?3:1
        }else eyeWait--
      }
      plume.value.w=0
      if(!device.mobile&&quality>1&&!frame?.reduced&&exhaustHeat.w>0){
        const q=plume.value.copy(exhaustHeat)
        q.w=1
        q.applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix)
        const depth=q.w
        if(depth>.75&&depth<12)q.set(.5+.5*q.x/depth,.5+.5*q.y/depth,depth,exhaustHeat.w)
        else q.w=0
      }
      renderer.setRenderTarget(resolved&&current?current:resolved);renderer.render(post,ortho)
      if(resolved&&current){
        renderer.setRenderTarget(resolved)
        renderer.render(gather,ortho)
      }
      if(resolved){renderer.setRenderTarget(null);renderer.render(display,ortho)}
    }finally{
      if(resolved)temporal.end()
      renderer.setRenderTarget(null)
    }
  }
  // Start building the full-screen passes while the city loads, so that the
  // first frame does not wait for them one after another.
  render.begin=(quality:number)=>{
    if(!quality||!supported)return
    const prev=renderer.getRenderTarget()
    if(!device.mobile){
      renderer.setRenderTarget(ao);renderer.compile(ambient,ortho)
      renderer.setRenderTarget(bloomTarget);renderer.compile(bloomScene,ortho)
      void halo.compile(renderer)
      if(eye)void eye.compile(renderer,ortho)
    }
    renderer.setRenderTarget(null);renderer.compile(post,ortho)
    renderer.setRenderTarget(prev)
  }
  // Compile for the same framebuffer as the first draw. Compiling the
  // scene for the screen would miss the linear HDR shader variants.
  render.warm=async(quality:number,shared:ReturnType<typeof streetRenderer>|undefined,ratio:()=>number,visibleOnly=false)=>{
    if(!quality||!supported)return warmScene(renderer,scene,cam,!shared||shared.coverScreen(),visibleOnly)
    try{
      resizeTarget(48,48)
      const compileList:Promise<unknown>[]=[]
      if(!device.mobile){
        if(linearDepth&&linearDepthScene){
          renderer.setRenderTarget(linearDepth)
          compileList.push(renderer.compileAsync(linearDepthScene,ortho))
        }
        if(shaftTarget&&shaftScene){
          renderer.setRenderTarget(shaftTarget)
          compileList.push(renderer.compileAsync(shaftScene,ortho))
        }
        renderer.setRenderTarget(ao)
        compileList.push(renderer.compileAsync(ambient,ortho))
        renderer.setRenderTarget(bloomTarget)
        compileList.push(renderer.compileAsync(bloomScene,ortho),...halo.compile(renderer))
        if(eye)compileList.push(...eye.compile(renderer,ortho))
      }
      renderer.setRenderTarget(null)
      compileList.push(renderer.compileAsync(post,ortho))
      await Promise.all(compileList)
      renderer.setRenderTarget(target)
      const release=await warmScene(renderer,scene,cam,true,visibleOnly)
      // Touch fullscreen pipelines while the street can still respond.
      dims.set(48,48)
      resizePost()
      if(!device.mobile){
        if(linearDepth&&linearDepthScene){renderer.setRenderTarget(linearDepth);renderer.render(linearDepthScene,ortho)}
        if(shaftTarget&&shaftScene){renderer.setRenderTarget(shaftTarget);renderer.render(shaftScene,ortho)}
        renderer.setRenderTarget(ao);renderer.render(ambient,ortho)
        bloomTarget.setSize(12,12);halo.resize();lastBloomW=lastBloomH=0
        renderer.setRenderTarget(bloomTarget);renderer.render(bloomScene,ortho)
        halo.render(renderer,haloShare(night.value))
        if(eye){
          eye.render(renderer,ortho,eye.begin(0,0,0))
          eye.reset()
        }
      }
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
      resizeTarget(dims.x,dims.y)
      lastDepthW=lastDepthH=lastAoW=lastAoH=lastShaftW=lastShaftH=lastBloomW=lastBloomH=0
      resizePost(true,true)
      for(const buffer of [target,linearDepth,shaftTarget,ao])if(buffer)renderer.initRenderTarget(buffer)
      await completeWarmup(renderer.getContext() as WebGL2RenderingContext)
      return release
    }finally{renderer.setRenderTarget(null)}
  }
  // The driver may have crossed into another district during warmup.
  // Compile the new pages for HDR, preserving the street canvas during yields.
  render.catchUp=async()=>{
    if(!supported)return
    renderer.setRenderTarget(target)
    try{
      const programs=renderer.info.programs??[],start=programs.length
      await renderer.compileAsync(scene,cam)
      await inSlices(uniforms(programs.slice(start)))
      await completeWarmup(renderer.getContext() as WebGL2RenderingContext)
    }finally{renderer.setRenderTarget(null)}
  }
  render.internal=undefined as T.Vector2|undefined
  render.drawCity=(draw:()=>void)=>draw()
  render.hidden=undefined as HiddenDraws|undefined
  // Match the active scene framebuffer so background precompilation builds
  // the exact linear HDR shader variants used by draw(), not screen-target ones.
  render.compileAsync=async(object:T.Object3D,quality:number)=>{
    const prev=renderer.getRenderTarget()
    renderer.setRenderTarget(quality&&supported?target:null)
    try{await renderer.compileAsync(object,cam,scene)}
    finally{renderer.setRenderTarget(prev)}
  }
  // Also draws the mesh once out of sight, see primeBody.ts.
  const primeBody=bodyPrimer(renderer,scene,target)
  render.prime=async(mesh:T.Mesh,quality:number)=>{
    await render.compileAsync(mesh,quality)
    return quality&&supported?primeBody(mesh):0
  }
  render.motion=temporal.motion
  return render
}
