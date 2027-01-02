import {shellReflection} from './newYear/skyGlow.ts'
// Lighting and screen reflections must travel with the same crests.
// Bias only the reflection pass to soften thin reflected silhouettes.
export const windCoordinates=`
vec4 windUV(vec2 p,float seconds){
  vec2 crossWind=vec2(dot(p,vec2(.094,.114)),dot(p,vec2(-.114,.094)));
  return vec4(p/17.+seconds*vec2(.008,.013),crossWind-seconds*.014);
}
`
export const windRipples=`
${windCoordinates}
vec2 windRipples(sampler2D field,vec2 p,float seconds,float bias){
  vec4 uv=windUV(p,seconds);
  vec2 swell=texture2D(field,uv.xy,bias).rg-.5;
  vec2 chop=texture2D(field,uv.zw,bias).rg-.5;
  return swell+chop;
}
`

// Both water passes meet inside the last ring of streamed terrain.
// Share the same world-space ripples and haze through that overlap.
export const riverLight={value:new Float32Array(4)}
// xyz: unit sun direction; w: direct sun glitter clarity (0 in overcast/rain/night).
export const riverSun={value:new Float32Array([0,1,0,0])}
// rgb: linear sun colour; a: low-sun elevation factor peaking at sunrise/sunset.
export const riverSunColor={value:new Float32Array([1,1,1,0])}
// Four angles to a vector: GLSL gives every element of a float array a whole
// one, and the ground has only 224 on many phones.
export const bankAngles={value:new Float32Array(128)}
// Beyond this radius only the horizon is guaranteed to render water.
// Its depth carries no reflection tag, so local reflections must end here.
export const waterOverlapEnd=274

const clamp01=(v:number)=>Math.max(0,Math.min(1,v))
const smoothstep=(e0:number,e1:number,x:number)=>{
  const t=clamp01((x-e0)/(e1-e0))
  return t*t*(3-2*t)
}

export function syncRiverSun(
  dir:{x:number,y:number,z:number},
  sunColor:{r:number,g:number,b:number},
  daylight:number,
  weather:string,
  sunOut=riverSun.value,
  colorOut=riverSunColor.value
){
  const len=Math.hypot(dir.x,dir.y,dir.z)||1
  const sx=dir.x/len,sy=dir.y/len,sz=dir.z/len
  const clear=weather==='Clear'
  const above=smoothstep(0,.05,sy)
  const clarity=clear?clamp01(daylight*2.5)*above:0
  const lowSun=clarity*(1-smoothstep(.12,.52,sy))
  sunOut[0]=sx;sunOut[1]=sy;sunOut[2]=sz;sunOut[3]=clarity
  colorOut[0]=sunColor.r;colorOut[1]=sunColor.g;colorOut[2]=sunColor.b;colorOut[3]=lowSun
}

export function schlickFresnel(ndv:number){
  const m=1-clamp01(ndv)
  const m2=m*m
  return .0204+.9796*(m2*m2*m)
}

export function evaluateSunGlitter(
  reflected:[number,number,number],
  fresnel:number,
  bankMask:number,
  sun=riverSun.value,
  sunColor=riverSunColor.value
):[number,number,number]{
  const clarity=sun[3]
  if(clarity<=.001)return [0,0,0]
  const rLen=Math.hypot(reflected[0],reflected[1],reflected[2])||1
  const spec=Math.max(0,(reflected[0]*sun[0]+reflected[1]*sun[1]+reflected[2]*sun[2])/rLen)
  const s2=spec*spec,s4=s2*s2,s8=s4*s4,s16=s8*s8,s32=s16*s16,s64=s32*s32,s128=s64*s64
  const low=sunColor[3]
  const sparkle=s128*(1.45+.95*low)
  const sheen=s16*(.08+.50*low)+s8*(.02+.24*low)
  const gain=clarity*(.28+.72*fresnel)*(1-bankMask*.88)
  const factor=(sparkle+sheen)*gain
  const r=sunColor[0]*(1+.18*low)*factor
  const g=sunColor[1]*(1-.16*low)*factor
  const b=sunColor[2]*(1-.48*low)*factor
  return [r,g,b]
}

export const riverWater=`
uniform vec4 bankAngles[${bankAngles.value.length/4}];
float bankAngle(int i){return bankAngles[i>>2][i&3];}
uniform vec4 riverSun;
${shellReflection}
uniform vec4 riverSunColor;
float schlickFresnel(float ndv){
  float m=1.-clamp(ndv,0.,1.);
  float m2=m*m;
  return .0204+.9796*(m2*m2*m);
}
vec3 sunGlitter(vec3 reflected,float fresnel,float bankMask){
  float clarity=riverSun.w;
  if(clarity<=.001)return vec3(0.);
  float spec=max(dot(normalize(reflected),riverSun.xyz),0.);
  float s2=spec*spec;
  float s4=s2*s2;
  float s8=s4*s4;
  float s16=s8*s8;
  float s32=s16*s16;
  float s64=s32*s32;
  float s128=s64*s64;
  float low=riverSunColor.w;
  // Tight sparkling specular core on wave facets + broader warm sheen at low sun.
  float sparkle=s128*(1.75+1.1*low);
  float sheen=s16*(.10+.58*low)+s8*(.025+.28*low);
  vec3 tint=mix(riverSunColor.rgb,riverSunColor.rgb*vec3(1.22,.85,.50),low);
  float gain=clarity*(.32+.68*fresnel)*(1.-bankMask*.86);
  return tint*(sparkle+sheen)*gain;
}
float bankReflection(vec2 direction,float rise){
  float bins=float(${bankAngles.value.length});
  float index=fract(atan(direction.y,direction.x)*.159154943+1.)*bins;
  int i=int(index);
  float ridge=mix(bankAngle(i),bankAngle((i+1)%${bankAngles.value.length}),fract(index));
  return smoothstep(0.,.016,ridge)*(1.-smoothstep(ridge-.018,ridge+.018,rise));
}

// Interpolated wind field breaks long sinusoidal bands without additional
// samplers on the terrain shader, which is already at the mobile limit.
float riverGust(vec2 p){
  vec2 cell=floor(p),t=fract(p);
  t=t*t*(3.-2.*t);
  vec4 k=dot(cell,vec2(.1031,.11369))+vec4(0.,.1031,.11369,.21679);
  k=fract(k);
  k*=k+33.33;
  k=fract(k*(k+k));
  return mix(mix(k.x,k.y,t.x),mix(k.z,k.w,t.x),t.y);
}
vec3 riverWater(vec2 p,float d,float seconds,float altitude){
  // On a grazing view, an axis aligned with the wind can remain sharp
  // for kilometres. Filter both swells by the full world-space footprint.
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  // Long gusts survive the horizon filter. Distort the short waves in
  // world space so crossing trains never lock into a regular lattice.
  vec2 drift=p+seconds*vec2(.56,-.27);
  vec2 curl=sin(drift*.023+sin(drift.yx*.013)*2.7);
  vec2 gust=sin(drift*vec2(.038,.061)+curl.yx*3.1);
  float patchWind=riverGust(drift*.016+curl*.26);
  float rough=.28+.54*patchWind+.20*curl.x*gust.y+.14*gust.x;
  vec2 q=p+gust*4.+curl*9.;
  vec2 shear=sin(vec2(dot(q,vec2(.26,.17)),dot(q,vec2(-.19,.34)))+seconds*vec2(.42,-.37));
  vec2 phase=vec2(dot(q,vec2(.38,1.72))+seconds,dot(q,vec2(1.19,-.64))-.79*seconds);
  float band=1.-smoothstep(.42,3.2,footprint);
  float wide=1.-smoothstep(1.2,6.5,footprint);
  float wave=dot(sin(phase+shear*2.35),vec2(.006,.004))*band*rough;
  float rise=(cameraPosition.y-altitude)/max(d,1.);
  vec2 toCam=cameraPosition.xz-p;
  vec3 viewVec=vec3(toCam.x,cameraPosition.y-altitude,toCam.y);
  vec3 viewDir=viewVec/max(length(viewVec),.001);
  vec3 n=normalize(vec3(shear.x*wide*rough*.066+wave*3.8,1.,shear.y*wide*rough*.066-wave*3.1));
  float fresnel=schlickFresnel(dot(n,viewDir));
  vec3 reflected=reflect(-viewDir,n);
  // Deep Dnipro body at steep angles blending via Schlick Fresnel into sky reflection at grazing views.
  vec3 deepBody=vec3(.009,.048,.069);
  vec3 skyRefl=mix(vec3(.074,.162,.248),vec3(.22,.32,.43),smoothstep(320.,1850.,d));
  // Sunset follows the solar azimuth. Facing away leaves a cool sky.
  float warmth=riverSunColor.w*smoothstep(-.55,.95,dot(reflected,riverSun.xyz));
  skyRefl=mix(skyRefl,vec3(.38,.275,.20),warmth*.78);
  vec3 surface=mix(deepBody,skyRefl,.20+.80*fresnel);
  surface*=.76+.44*patchWind+.075*wide*shear.x*gust.y;
  float bank=bankReflection(p-cameraPosition.xz,rise+wave*5.);
  float crest=smoothstep(.0055,.0105,wave)*band*smoothstep(.45,.95,rough);
  vec3 glitter=sunGlitter(reflected,fresnel,bank)*(1.+1.05*riverSunColor.w);
  return mix(surface,vec3(.020,.046,.052),bank*.89)+wave*1.75+vec3(.22,.26,.30)*crest*.22+glitter+festivalReflection(reflected,.95)*(1.-bank)*3.;
}
vec3 aerialVeil(vec3 color,vec3 haze,float daylight,float rain,float d){
  color*=mix(.065,1.,daylight)*(1.-.37*rain);
  // Ease out of the near-water overlap before separating the far banks.
  // Here rain is the overcast flag. Mist and rain use the local fog alone.
  float farAir=daylight*smoothstep(${waterOverlapEnd}.,1700.,d);
  // Subtle morning/low-sun river mist resting over the Dnipro surface.
  float morningMist=riverSunColor.w*daylight*(1.-rain)*smoothstep(90.,520.,d)*.24;
  float extinction=.000235+farAir*mix(.000035,.000115,rain);
  vec3 tint=mix(vec3(.86,.84,.8),vec3(.8,.85,.98),farAir);
  vec3 veiled=mix(color,haze*tint,1.-exp(-extinction*d));
  return mix(veiled,mix(haze,vec3(.92,.95,1.),.35),morningMist);
}
`
export const blendRiver=`
  float reach=length(cameraPosition.xz-st);
  float overlap=water*riverLight.x*smoothstep(115.,${waterOverlapEnd}.,reach);
  vec3 river=riverWater(st,reach,riverLight.y,terrainPosition.y);
  if(water>0.){
    vec3 eye=normalize(vViewPosition);
    vec3 reflected=reflect(-eye,normal)*mat3(viewMatrix);
    float facing=clamp(dot(normal,eye),0.,1.);
    float fresnel=schlickFresnel(facing);
    float rise=(cameraPosition.y-terrainPosition.y)/max(1.,reach);
    float bank=bankReflection(st-cameraPosition.xz,mix(rise,reflected.y,.54))*riverLight.x;
    // Long low waves reflect wooded banks. Steeper facets catch the sky.
    // Preserve warm horizon glow at sunset and neutral sky in overcast.
    float low=riverSunColor.w*smoothstep(-.55,.95,dot(reflected,riverSun.xyz));
    vec3 horizonMul=mix(mix(vec3(.72,.84,.98),vec3(1.04,.88,.72),low),vec3(.84,.88,.92),riverLight.w);
    vec3 zenithMul=mix(mix(vec3(.28,.52,.88),vec3(.44,.54,.78),low),vec3(.58,.64,.70),riverLight.w);
    vec3 skyTint=fogColor*mix(horizonMul,zenithMul,smoothstep(0.,.42,reflected.y));
    vec3 bankTint=vec3(.056,.092,.082)*mix(.07,1.,riverLight.z);
    vec3 mirror=mix(skyTint,bankTint,bank);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,mirror,water*(.12+.80*fresnel));
    gl_FragColor.rgb+=(sunGlitter(reflected,fresnel,bank)+festivalReflection(reflected,.85)*(1.-bank))*water;
  }
  if(overlap>0.){
    gl_FragColor.rgb=mix(gl_FragColor.rgb,aerialVeil(river,fogColor,riverLight.z,riverLight.w,reach),overlap);
  }
  #include <tonemapping_fragment>
`
