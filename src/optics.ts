import {mirroredWater} from './waterMirror.ts'
import {time,waterWaves} from './surface.ts'
import type {windowProbes} from './reflections.ts'
import {projection} from './windowLight.ts'
import {fullscreenVert,gtaoFrag,bloomPrefilterFrag,kawaseBlurFrag,compositeHelpers} from './postShaders.ts'
import * as T from 'three'

export type OpticsEnv={
  sunDir:T.Vector3
  sunColor:T.Color
  fogColor:T.Color
  sunStrength:number
  overcast:number
}

function rt(w=1,h=1){
  return new T.WebGLRenderTarget(w,h,{
    type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter
  })
}

// Lean 4-pass post pipeline (50-60 FPS on integrated/Apple GPU):
// 1. Half-res dual-scale GTAO (8 taps, bilateral upsampled in composite)
// 2. Quarter-res HDR soft-knee prefilter + Eighth-res Dual-Kawase optical bloom
// 3. Full-res composite: CAS sharpening, bilateral GTAO, Bend-Studio SSCS,
//    water/puddle SSR, directional Mie sun glow, AgX Punchy grade & film dither.
export function optics(renderer:T.WebGLRenderer,cam:T.PerspectiveCamera,scene:T.Scene,road:ReturnType<typeof windowProbes>['road']){
  const supported=renderer.extensions.has('EXT_color_buffer_float')
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  const aoTarget=rt(),bloomQ=rt(),bloomE=rt()
  const quad=new T.PlaneGeometry(2,2)
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const makePass=(material:T.ShaderMaterial)=>{const s=new T.Scene();s.add(new T.Mesh(quad,material));return s}

  const night={value:0},rain={value:false},fast={value:false}
  const dims=new T.Vector2(),halfDims=new T.Vector2(),halfTexel={value:new T.Vector2()}
  const sunDirWorld={value:new T.Vector3(0,1,0)}
  const sunDirView={value:new T.Vector3(0,1,0)}
  const sunTint={value:new T.Color(0xfff3e1)}
  const sunStrength={value:1},overcast={value:0},bloomScale={value:.09},casStrength={value:.58}

  const gtaoMat=new T.ShaderMaterial({
    uniforms:{depthMap:{value:target.depthTexture},size:{value:halfDims},invProjection:{value:cam.projectionMatrixInverse},fast},
    depthTest:false,depthWrite:false,vertexShader:fullscreenVert,fragmentShader:gtaoFrag
  })
  const gtaoPass=makePass(gtaoMat)

  const preTexel={value:new T.Vector2()},bloomThreshold={value:1.45}
  const preMat=new T.ShaderMaterial({
    uniforms:{source:{value:target.texture},texel:preTexel,threshold:bloomThreshold},
    depthTest:false,depthWrite:false,vertexShader:fullscreenVert,fragmentShader:bloomPrefilterFrag
  })
  const prePass=makePass(preMat)

  const blurTexel={value:new T.Vector2()}
  const blurMat=new T.ShaderMaterial({
    uniforms:{source:{value:bloomQ.texture},texel:blurTexel},
    depthTest:false,depthWrite:false,vertexShader:fullscreenVert,fragmentShader:kawaseBlurFrag
  })
  const blurPass=makePass(blurMat)

  const compositeMat=new T.ShaderMaterial({
    uniforms:{
      ...road,rain,fast,waterTime:time,waves:{value:waterWaves},
      waterProjection:{value:cam.projectionMatrix},eyeWorld:{value:cam.matrixWorld},
      night,image:{value:target.texture},depthMap:{value:target.depthTexture},
      aoMap:{value:aoTarget.texture},bloomNear:{value:bloomQ.texture},bloomFar:{value:bloomE.texture},
      size:{value:dims},halfTexel,invProjection:{value:cam.projectionMatrixInverse},
      sunDirWorld,sunDirView,sunTint,sunStrength,overcast,bloomScale,casStrength
    },
    depthTest:false,depthWrite:false,
    vertexShader:fullscreenVert,
    fragmentShader:`
      uniform bool rain,fast;
      uniform mat4 eyeWorld,invProjection,waterProjection;
      uniform samplerCube streetSky,lastSky;
      uniform vec3 streetCenter,lastCenter,sunDirWorld,sunDirView,sunTint;
      uniform float streetMix,streetReady,night,sunStrength,overcast,bloomScale,casStrength;
      uniform sampler2D image,depthMap,aoMap,bloomNear,bloomFar;
      uniform vec2 size,halfTexel;
      varying vec2 st;
      ${projection}
      ${compositeHelpers}
      ${mirroredWater}
      void main(){
        vec4 pixel=texture2D(image,st);
        float rawD=texture2D(depthMap,st).r;
        bool isSky=rawD>=.99985;
        vec2 texel=1./size;
        vec3 color=pixel.rgb;
        if(!isSky){
          if(casStrength>.01)color=perceptualCAS(color,texel,casStrength);
          vec3 p=point(st);
          vec3 normal=fastNormal(p);
          // Depth-guided bilateral upsample of half-res dual-scale GTAO.
          float vis=bilateralAO(st,-p.z,halfTexel);
          float luma=dot(color,vec3(.2126,.7152,.0722));
          float aoWeight=1.-smoothstep(.9,2.8,luma);
          // Slight cool shadow-cavity tint keeps crevices photographic rather than muddy grey.
          color*=mix(vec3(.92,.96,1.03),vec3(1.),mix(1.,vis,aoWeight))*mix(1.,vis,aoWeight);
          // Crisp Bend-Studio Screen-Space Contact Shadows ground curbs, bollards, shoes & chairs.
          float sscs=contactShadow(p,normal,sunDirView,sunStrength);
          color*=mix(vec3(.76,.85,.98),vec3(1.),sscs);
          if(pixel.a>1.94)color=waterMirror(p,color);
          if(rain&&pixel.a<.99&&-p.z<42.){
            float wetness=1.-pixel.a;
            vec3 pos=(eyeWorld*vec4(p,1.)).xyz;
            vec3 eye=normalize(p);
            float edge=1.-clamp(dot(-eye,normal),0.,1.);
            float fresnel=.06+.38*edge*edge+wetness*.18;
            vec3 envRef=vec3(0.);
            if(streetReady>.5){
              vec3 ray=mat3(eyeWorld)*reflect(eye,normal);
              float mip=mix(1.75,.35,smoothstep(.45,.92,wetness));
              envRef=textureLod(streetSky,streetRay(pos-streetCenter,ray),mip).rgb;
              if(streetMix<1.)envRef=mix(textureLod(lastSky,streetRay(pos-lastCenter,ray),mip).rgb,envRef,streetMix);
            }
            float ssrHit=0.;
            vec3 ssrCol=wetness>.52?puddleSSR(p,normal,ssrHit):vec3(0.);
            vec3 refl=mix(envRef,ssrCol,ssrHit*.85);
            float distFade=1.-smoothstep(18.,42.,-p.z);
            color=mix(color,color+refl*.85,wetness*fresnel*distFade);
          }
          // Directional Mie warm sun-inscattering on distant streets when looking toward the sun.
          float dist=length(p);
          vec3 worldPos=(eyeWorld*vec4(p,1.)).xyz;
          vec3 rayDir=normalize(worldPos-eyeWorld[3].xyz);
          float sunAlign=max(0.,dot(rayDir,sunDirWorld));
          float mie=pow(sunAlign,8.)*.45*sunStrength*(1.-overcast*.88);
          color+=sunTint*mie*(1.-exp(-dist*.0014))*(1.-night);
        }
        // Two-scale optical HDR bloom (quarter + eighth res).
        vec3 bloom=(texture2D(bloomNear,st).rgb*.38+texture2D(bloomFar,st).rgb*.62)*bloomScale;
        color+=bloom;
        // Subtle vignette.
        vec2 offset=st-.5;
        color*=1.04-.26*dot(offset,offset);
        // AgX Punchy look: deepen shadow toe & restore rich natural chroma before AgX roll-off.
        float lum=dot(color,vec3(.2126,.7152,.0722));
        color=mix(vec3(lum),color,1.16);
        color=max(color,vec3(0.));
        color=pow(color,vec3(1.08));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(13.0141,75.1382)))*43579.93)-.5)*.008;
      }`
  })
  const compositePass=makePass(compositeMat)

  const invView=new T.Matrix3()
  let lastW=0,lastH=0
  function syncSizes(w:number,h:number){
    if(w===lastW&&h===lastH)return
    lastW=w;lastH=h
    target.setSize(w,h)
    const hw=Math.max(1,w>>1),hh=Math.max(1,h>>1)
    const qw=Math.max(1,w>>2),qh=Math.max(1,h>>2)
    const ew=Math.max(1,w>>3),eh=Math.max(1,h>>3)
    halfDims.set(hw,hh)
    halfTexel.value.set(1/hw,1/hh)
    aoTarget.setSize(hw,hh)
    bloomQ.setSize(qw,qh)
    bloomE.setSize(ew,eh)
  }

  renderer.info.autoReset=false
  const draw=(quality:number,darkness:number,wet:boolean,movingFast=false,env?:OpticsEnv)=>{
    rain.value=wet
    night.value=darkness
    fast.value=movingFast
    if(env){
      sunDirWorld.value.copy(env.sunDir)
      invView.setFromMatrix4(cam.matrixWorldInverse)
      sunDirView.value.copy(env.sunDir).applyMatrix3(invView).normalize()
      sunTint.value.copy(env.sunColor)
      sunStrength.value=env.sunStrength
      overcast.value=env.overcast
    }
    bloomThreshold.value=T.MathUtils.lerp(1.55,.72,darkness)
    bloomScale.value=T.MathUtils.lerp(wet?.12:.065,.42,darkness)
    casStrength.value=quality>=2?.62:.52

    renderer.info.reset()
    if(!quality||!supported){renderer.render(scene,cam);return}
    renderer.getDrawingBufferSize(dims)
    syncSizes(dims.x,dims.y)

    // 1. Main HDR MSAA render
    renderer.setRenderTarget(target)
    renderer.render(scene,cam)

    // 2. Half-res dual-scale GTAO + Quarter/Eighth-res optical bloom
    const prevShadows=renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate=false
    renderer.setRenderTarget(aoTarget)
    renderer.render(gtaoPass,ortho)

    preTexel.value.set(1/dims.x,1/dims.y)
    renderer.setRenderTarget(bloomQ)
    renderer.render(prePass,ortho)

    blurTexel.value.set(1/bloomQ.width,1/bloomQ.height)
    renderer.setRenderTarget(bloomE)
    renderer.render(blurPass,ortho)

    // 3. Final composite to screen
    renderer.setRenderTarget(null)
    renderer.render(compositePass,ortho)
    renderer.shadowMap.autoUpdate=prevShadows
  }

  // Compile hidden pools against the active render target so output colour
  // space and tone mapping match gameplay instead of compiling unused variants.
  const warm=(quality:number,object:T.Object3D)=>{
    const prev=renderer.getRenderTarget()
    if(quality&&supported){
      renderer.getDrawingBufferSize(dims)
      syncSizes(dims.x,dims.y)
      renderer.setRenderTarget(target)
    }else renderer.setRenderTarget(null)
    try{renderer.compile(object,cam,scene)}
    finally{renderer.setRenderTarget(prev)}
  }
  return Object.assign(draw,{warm})
}
