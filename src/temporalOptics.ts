import {VehicleMotion,vehicleReprojection} from './vehicleMotion.ts'
import * as T from 'three'

export const fullscreenVertex=`
varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`

// Shared by reprojection and the shutter. Sky has rotation but no parallax.
export const reprojection=`
uniform mat4 previousView,previousProjection;
uniform vec2 jitterUV;
${vehicleReprojection}
vec3 reproject(vec3 p,bool sky){
  vec3 old=sky?mat3(previousView)*p:previousPoint(p);
  vec4 clip=previousProjection*vec4(old,1.);
  return vec3(clip.xy/max(clip.w,1e-5)*.5+.5,-old.z);
}
`

// A subpixel feature can cover one pixel for a single frame during a pan.
// Attenuate only strong outliers beyond all four neighbours. A continuous
// line has support along its axis and keeps its contrast. Reuse the same
// bounds for history clipping on high quality.
export const pixelResolve=`
vec3 resolvePixel(vec3 color,out vec3 lo,out vec3 hi){
  vec2 d=1./size;
  vec3 l=texture2D(image,st-vec2(d.x,0.)).rgb;
  vec3 r=texture2D(image,st+vec2(d.x,0.)).rgb;
  vec3 u=texture2D(image,st+vec2(0.,d.y)).rgb;
  vec3 b=texture2D(image,st-vec2(0.,d.y)).rgb;
  lo=min(min(l,r),min(u,b));
  hi=max(max(l,r),max(u,b));
  vec3 bounded=clamp(color,lo,hi);
  const vec3 luma=vec3(.25,.5,.25);
  float gap=abs(dot(color-bounded,luma));
  float scale=.12+dot(max(color,bounded),luma);
  return mix(color,bounded,.45*smoothstep(.12,.5,gap/scale));
}
`

export const accumulate=`
uniform sampler2D history;
uniform bool historyValid;
vec4 accumulateHDR(vec3 color,vec3 p,float depth,float surface,vec3 lo,vec3 hi){
  bool sky=depth>.9999998;
  float encoded=sky?0.:log2(1.-p.z);
  vec4 current=vec4(color,encoded);
  // Water and wet reflections depend on rays in the current frame.
  if(!historyValid||surface<.99||surface>1.94)return current;
  vec3 old=reproject(p,sky);
  // History is resolved at pixel centres. Remove the current lens jitter
  // before sampling, or a slow pan jumps between adjacent history texels.
  vec2 uv=old.xy-jitterUV;
  vec2 border=min(uv,1.-uv)*size;
  if(old.z<=0.||min(border.x,border.y)<1.)return current;
  vec4 prior=texture2D(history,uv);
  float expected=sky?0.:log2(1.+old.z);
  float velocity=length((uv-st)*size);
  bool sameSurface=abs(prior.a-expected)<=.020&&sky==(prior.a==0.);
  if(!sameSurface&&velocity>.55)return current;
  // Limit history to the current pixel footprint. The colour test handles
  // moving actors and lighting changes for which camera reprojection is invalid.
  lo=min(lo,color);
  hi=max(hi,color);
  vec3 margin=.018+.045*max(color,vec3(0.));
  vec3 delta=abs(prior.rgb-color);
  float contrast=max(delta.r,max(delta.g,delta.b))/(.16+max(color.r,max(color.g,color.b)));
  float weight=.86*(1.-.88*smoothstep(.18,1.1,contrast))*(1.-.62*smoothstep(2.,22.,velocity));
  // Subpixel coverage can alternate between a wire and the sky while the
  // camera is still. Keep only locally bounded colour across that edge.
  if(!sameSurface)weight=min(.68,weight+.36);
  return vec4(mix(color,clamp(prior.rgb,lo-margin,hi+margin),weight),encoded);
}
`

export const shutter=`
uniform sampler2D resolved;
uniform float shutterFraction,rush;
// The player's car is tracked first. It travels with the lens, so a long
// streak of road or facade must not pick up its paint.
bool ownCar(vec2 uv,float encoded){
  if(movingCount<1||encoded<=0.)return false;
  float z=exp2(encoded)-1.;
  vec2 xy=(uv*2.-1.+previousProjection[2].xy)/vec2(previousProjection[0].x,previousProjection[1].y);
  vec3 q=(bodyLocal[0]*vec4(xy*z,-z,1.)).xyz;
  // The road under the sills is not the car: leaving it out cut a hard edge
  // into the shadow and the nitro glow behind the bumper.
  return q.y>.075&&all(lessThan(abs(q),bodyExtent[0]+.06));
}
vec3 expose(vec3 p,float depth){
  vec4 center=texture2D(resolved,st);
  if(shutterFraction<=0.||p.z> -3.)return center.rgb;
  bool sky=depth>.9999998;
  vec3 old=reproject(p,sky);
  if(old.z<=0.)return center.rgb;
  vec2 velocity=(st+jitterUV-old.xy)*size;
  // Town speeds move the street only a few pixels a frame, so it stretches them.
  float travel=length(velocity)*shutterFraction*(1.+rush);
  float edge=smoothstep(.18,.48,abs(st.x-.5))*smoothstep(3.,12.,travel);
  // At road speed the streak may grow to a share of the picture instead of a
  // few pixels, which a sharp screen hides. The vanishing point barely moves,
  // so the way ahead stays clear on its own.
  float pixels=min(travel*(1.+.6*edge),mix(8.+8.*edge,max(16.,.034*size.y),rush));
  if(pixels<.6)return center.rgb;
  float streak=rush*smoothstep(10.,24.,pixels);
  int taps=pixels>14.?10:4;
  // Offset long streaks from pixel to pixel, or the taps show as ghosts.
  float shift=pixels>14.?fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5:0.;
  vec2 spread=normalize(velocity)*pixels/size;
  vec3 sum=center.rgb*2.;
  float total=2.;
  for(int i=0;i<10;i++){
    if(i>=taps)break;
    float stepAlong=(float(i)+.5+shift)/float(taps)-.5;
    vec2 uv=st+spread*stepAlong;
    vec4 sampleColor=texture2D(resolved,uv);
    // Keep foreground, skyline and roadside detail out of unrelated pixels.
    // The road crosses many depths along one streak, so a long one only
    // leaves out the player's own car.
    float near=1.-smoothstep(.016,.065,abs(sampleColor.a-center.a));
    if(streak>0.)near=ownCar(uv,sampleColor.a)?0.:mix(near,1.,streak);
    float weight=near*(1.-abs(stepAlong));
    sum+=weight*sampleColor.rgb;
    total+=weight;
  }
  return sum/total;
}
`

// The experimental resolve reads the fully lit neighbourhood. Its history
// shares the high preset's log depth encoding and camera cut policy.
export const neighborhoodResolve=`
uniform sampler2D current,history;
uniform bool historyValid;
void main(){
  float depth=texture2D(depthMap,st).r;
  bool sky=depth>.9999998;
  vec3 p=point(st);
  vec3 fresh=texture2D(current,st).rgb;
  gl_FragColor=vec4(fresh,sky?0.:log2(1.-p.z));
  if(!historyValid)return;
  // Undo the lens shift for reprojection so stationary samples accumulate
  // at pixel centres instead of repeatedly filtering a jittered history.
  p.xy-=2.*jitterUV*vec2(invProjection[0].x,invProjection[1].y)*(-p.z);
  vec3 old=reproject(p,sky);
  if(old.z<=0.||any(greaterThanEqual(abs(old.xy-.5),vec2(.5))))return;
  vec4 prior=texture2D(history,old.xy);
  float motion=length((old.xy-st)*size);
  float error=abs(prior.a-(sky?0.:log2(1.+old.z)));
  // At a stationary silhouette jitter can alternate foreground and sky.
  float reject=smoothstep(.014,.07,error)*smoothstep(.05,1.,motion);
  if(reject>=1.)return;
  vec3 lo=fresh,hi=fresh;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    if(x==0&&y==0)continue;
    vec3 c=texture2D(current,st+vec2(float(x),float(y))/size).rgb;
    lo=min(lo,c);
    hi=max(hi,c);
  }
  float weight=mix(.875,.55,smoothstep(0.,12.,motion))*(1.-reject);
  gl_FragColor.rgb=mix(fresh,clamp(prior.rgb,lo,hi),weight);
}
`

export function temporalMode(quality:number,mobile:boolean,reduced:boolean,trial:boolean,seated=false,driving=false){
  // Glass and dashboard move with the lens. Reprojecting them as street geometry
  // drags previous frames across the windshield even with the shutter off.
  if(!quality||mobile||reduced||seated)return 'off'
  if(trial)return 'neighborhood'
  // Medium quality keeps no history. A moving car only borrows the shutter.
  return quality>1?'high':driving?'shutter':'off'
}

export type TemporalFrame={key:string,seconds:number,blur:boolean,seated?:boolean,reduced:boolean,high?:boolean,cut?:number,rush?:number}

// Render history is owned by the full city camera. Startup, probe and
// shadow cameras never advance it. RGBA16F alpha stores logarithmic depth.
export function temporalOptics(cam:T.PerspectiveCamera){
  const motion=new VehicleMotion()
  const buffer=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  let read=buffer(),write=buffer(),key='',sequence=0
  const previousProjection=new T.Matrix4(),lastView=new T.Matrix4(),currentProjection=new T.Matrix4()
  const previousView=new T.Matrix4(),jitterUV=new T.Vector2()
  const historyValid={value:false},history={value:read.texture},resolved={value:write.texture}
  const shutterFraction={value:0},rush={value:0}
  let single=false
  const samples=[[-.25,-1/6],[.25,1/6],[-.375,7/18],[.375,-7/18],[-.125,5/18],[.125,-5/18],[-.4375,-1/18],[.4375,1/18]] as const
  function reset(){
    // Release both full-size buffers if the adaptive budget leaves the
    // temporal path. A later promotion starts with an empty history.
    if(sequence){read.setSize(1,1);write.setSize(1,1)}
    key='';sequence=0
  }
  // `only` exposes the finished frame without history: one buffer, no jitter.
  function begin(size:T.Vector2,frame:TemporalFrame,only=false){
    const resized=single!==only||write.width!==size.x||write.height!==size.y
    single=only
    if(resized){read.setSize(only?1:size.x,only?1:size.y);write.setSize(size.x,size.y)}
    cam.updateMatrixWorld()
    currentProjection.copy(cam.projectionMatrix)
    previousView.multiplyMatrices(lastView,cam.matrixWorld)
    motion.prepare(cam.matrixWorld,lastView)
    const relative=previousView.elements
    const moved=Math.hypot(relative[12],relative[13],relative[14])
    // Cuts and long frames cannot produce useful velocity. Never reuse
    // history across a resize, teleport, abrupt turn or lens change.
    // The old projection reprojects a lens that widens with speed. Only a cut
    // to another lens is useless, or the blur would stop while accelerating.
    const zoom=currentProjection.elements[5]/previousProjection.elements[5]
    const valid=sequence>0&&!resized&&key===frame.key&&frame.seconds>0&&frame.seconds<.12
      &&moved<5&&relative[10]>.92&&Math.abs(zoom-1)<.02
    historyValid.value=valid&&!only
    if(!valid)sequence=0
    key=frame.key
    const [x,y]=only?[0,0]:samples[sequence%samples.length]
    jitterUV.set(x/size.x,y/size.y)
    cam.projectionMatrix.elements[8]+=2*jitterUV.x
    cam.projectionMatrix.elements[9]+=2*jitterUV.y
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    // The same exposure time at 60 and 120 Hz, a third longer at full speed.
    rush.value=frame.rush??0
    shutterFraction.value=valid&&frame.blur&&!frame.reduced?
      Math.min(.65+.35*rush.value,(1+.35*rush.value)/(120*frame.seconds)):0
    history.value=read.texture
    resolved.value=write.texture
    return write
  }
  function end(){
    cam.projectionMatrix.copy(currentProjection)
    cam.projectionMatrixInverse.copy(currentProjection).invert()
    previousProjection.copy(currentProjection)
    lastView.copy(cam.matrixWorldInverse)
    if(!single){
      const old=read
      read=write
      write=old
    }
    sequence++
  }
  return {begin,end,reset,motion,uniforms:{...motion.uniforms,previousProjection:{value:previousProjection},previousView:{value:previousView},
    jitterUV:{value:jitterUV},historyValid,history,resolved,shutterFraction,rush}}
}
