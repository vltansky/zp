import {skylineReach} from './riverSkyline.ts'
import {riverWater,waterOverlapEnd} from './riverWater.ts'
import {aerialSampling} from './aerialSampling.ts'
import {farLamplight} from './farLamplight.ts'
import {ATMOSPHERE_LUT_MAX} from './atmosphereLut.ts'
import {farSnow} from './snowCover.ts'

export const sampling=`
uniform sampler2D field;
uniform vec4 region;
uniform float strength;
uniform vec3 haze;
uniform float daylight;
uniform float rain;
varying vec3 location;
varying float crown,wet;
vec2 survey(vec2 p){return (p-region.xy)/region.zw;}
`

// Fragment-only directional haze helper backed by the precomputed 256x64 LUT.
// Blends smoothly past the near-water overlap so local fog transitions cleanly.
export const directionalHaze=`
uniform sampler2D atmosphereLut;
uniform vec3 sunVector;
vec3 horizonHaze(vec3 baseHaze,vec3 worldPos,float d){
  vec2 ray=worldPos.xz-cameraPosition.xz;
  float len=max(length(ray),1.);
  vec2 sunXZ=sunVector.xz;
  float sunLen=length(sunXZ);
  float cosAz=sunLen>.0001?clamp(dot(ray/len,sunXZ/sunLen),-1.,1.):0.;
  float u=cosAz*.5+.5;
  float v=clamp(1.-d/4400.,0.,1.)*.45;
  vec3 lutHaze=texture2D(atmosphereLut,vec2(u,v)).rgb*${ATMOSPHERE_LUT_MAX.toFixed(1)};
  float w=smoothstep(${waterOverlapEnd}.,1600.,d)*(1.-rain);
  return mix(baseHaze,lutHaze,w*.72);
}
`

// From the air the nearest ground is hundreds of metres away, and the street's
// summer haze would hide everything past the next district. Up there use the
// air of a clear day: distance turns the land blue before it turns it pale.
export const highAir=`
vec3 highAir(vec3 lit,vec3 veil,float rain,float d){
  vec3 through=exp(-vec3(.000042,.000055,.00008)*(1.+1.1*rain)*d);
  // Towards the very horizon the land melts into the brighter air behind it.
  return mix(veil*mix(vec3(.8,.87,.98),vec3(.93,.96,1.),smoothstep(9000.,36000.,d)),lit,through);
}
`
export const highVeil=highAir+`
vec3 airVeil(vec3 color,vec3 veil,float daylight,float rain,float d,float aloft){
  vec3 low=aerialVeil(color,veil,daylight,rain,d);
  if(aloft<.001)return low;
  return mix(low,highAir(color*mix(.065,1.,daylight)*(1.-.37*rain),veil,rain,d),aloft);
}
`

// Depth inside the slice kept for the distant layers. Past the street's reach
// the rest of the map shares what is left.
export const bankDepth=`float bankDepth(float range){
  return .999899+.0001*(range<4400.?.85*range/4400.:1.-.15*4400./range);
}
`
export const project=bankDepth+`vec4 projectBank(vec3 world,float range){
  vec4 clip=projectionMatrix*viewMatrix*vec4(world,1.);
  // Reserve the last part of the depth buffer for both distant layers.
  // Preserve the near camera's precision and let ridges occlude far walls.
  clip.z=clip.w*bankDepth(range);
  return clip;
}`

export const distantVertex=sampling+project+`
uniform float bearing,arc,edge;
void main(){
  float t=bearing+position.x*arc;
  float r=position.y;
  vec2 p=cameraPosition.xz+vec2(sin(t),-cos(t))*r;
  vec3 data=texture2D(field,survey(p)).rgb;
  // The water sentinel must never interpolate into a tall tree at the edge.
  vec2 sampleAt=survey(p)*vec2(textureSize(field,0))-.5;
  vec2 f=fract(sampleAt);
  vec4 weights=vec4(1.-f.x,f.x,1.-f.x,f.x)*vec4(1.-f.y,1.-f.y,f.y,f.y);
  ivec2 at=ivec2(floor(sampleAt));
  ivec2 last=textureSize(field,0)-1;
  vec4 heights=vec4(
    texelFetch(field,clamp(at,ivec2(0),last),0).g,
    texelFetch(field,clamp(at+ivec2(1,0),ivec2(0),last),0).g,
    texelFetch(field,clamp(at+ivec2(0,1),ivec2(0),last),0).g,
    texelFetch(field,clamp(at+ivec2(1),ivec2(0),last),0).g);
  vec4 river=step(.5,heights);
  wet=dot(weights,river);
  crown=min(dot(weights,heights*(1.-river))*22.,1.45);
  float cover=smoothstep(edge-35.,edge+118.,r);
  float altitude=data.r*127.5+cover*crown*3.85-1.7*(1.-cover);
  location=vec3(p.x,altitude,p.y);
  gl_Position=projectBank(location,r);
  // Keep the coarse reservoir bank behind the modeled spillway. The
  // reservoir step otherwise paints over the concrete in distant views.
  vec2 damWindow=smoothstep(vec2(-2240.,-2300.),vec2(-2200.,-2270.),p)
    *(1.-smoothstep(vec2(-1350.,-1670.),vec2(-1310.,-1640.),p));
  gl_Position.z=mix(gl_Position.z,gl_Position.w*.999997,damWindow.x*damWindow.y);
}`

export const distantFragment=sampling+directionalHaze+riverWater+highVeil+aerialSampling+farLamplight+`
uniform sampler2D aerial;
uniform float seconds,aloft;
void main(){
  vec2 p=location.xz;
  vec2 uv=survey(p);
  vec2 margin=min(uv,1.-uv)*region.zw;
  float d=length(cameraPosition.xz-p);
  float visibility=strength*smoothstep(0.,185.,min(margin.x,margin.y))*(1.-smoothstep(3460.,4390.,d));
  vec2 photo=aerialUV(p);
  vec3 base=mix(vec3(.092,.095,.058),texture2D(aerial,photo).rgb,aerialWeight(photo));
  vec4 data=texture2D(field,uv);
  // Do not project water up the face of a sloping triangle. The vertex
  // coverage follows the same interpolation as the terrain itself.
  float water=smoothstep(.73,.995,wet);
  float crowns=clamp(data.g*25.5,0.,1.)*(1.-smoothstep(.12,.25,data.g));
  vec3 n=normalize(cross(dFdx(location),dFdy(location)));
  float slope=clamp(.9+.4*n.x-.23*n.z,.55,1.15);
  float woods=mix(smoothstep(.08,.85,crown),crowns,.57);
  vec3 land=mix(base*1.17+vec3(.033,.037,.02),base*.64+vec3(.016,.045,.013),woods);
  ${farSnow('land','woods')}
  land*=mix(.86,slope,.43)*(.78+.51*crowns);
  // Damp sand darkens toward the surveyed waterline. Preserve the
  // aerial colour and the water blend shared with the near river.
  float strand=smoothstep(.03,.72,wet)*(1.-aloft);
  land*=mix(vec3(1.),vec3(.42,.50,.57),strand);
  // Preserve the exposed faces when the 4 m terrain gives way to the horizon.
  float exposure=smoothstep(.28,.86,data.a)*smoothstep(.015,.21,1.-abs(n.y));
  float joints=.78+.16*sin(p.x*.71+p.y*.26)+.09*cos(p.y*1.13-p.x*.3);
  land=mix(land,vec3(.092,.084,.078)*joints*slope,exposure);
  // From the air the ground fills the frame. Sunlit steppe green reads warm
  // there, while the street view keeps its cool distant bank.
  land=mix(land,land*vec3(1.75,1.45,1.05)+vec3(.012,.008,0.),aloft);
  vec3 lake=riverWater(p,d,seconds,location.y);
  vec3 color=mix(land/(1.+1.36*land),lake*mix(.76,1.,smoothstep(.97,1.,wet)),water);
  color=airVeil(color,horizonHaze(haze,location,d),daylight,rain,d,aloft);
  if(lampShare*nightPower>.001)color+=farLamplight(base*(1.-water)*(1.-.6*woods),p,d);
  gl_FragColor=vec4(color,visibility);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const buildingVaryings=`
varying vec4 bays,finish;
`
export const blocksVertex=sampling+project+buildingVaryings+`
attribute vec4 grid,tint;
void main(){
  location=position;
  bays=grid;
  finish=tint;
  gl_Position=projectBank(position,length(position.xz-cameraPosition.xz));
}`

export const blocksFragment=sampling+directionalHaze+riverWater+buildingVaryings+`
uniform float edge;

// Area of a periodic strip inside a pixel. Beyond a single bay, use its
// mean coverage so slow camera pans cannot make whole floors blink.
float strip(float x,float width,float centre,float px){
  float offset=abs(fract(x)-centre);
  float area=clamp((.5*(width+px)-offset)/px,0.,min(width/px,1.));
  return mix(area,width,smoothstep(.42,1.,px));
}
void main(){
  vec2 span=max(fwidth(bays.xy),vec2(.0001));
  vec3 n=normalize(cross(dFdx(location),dFdy(location)));
  float d=length(cameraPosition.xz-location.xz);
  vec2 uv=survey(location.xz);
  vec2 margin=min(uv,1.-uv)*region.zw;
  float visibility=strength*smoothstep(edge,edge+120.,d)*smoothstep(0.,185.,min(margin.x,margin.y))*(1.-smoothstep(3460.,${skylineReach}.,d));
  if(visibility<.005)discard;
  float x=bays.x,y=bays.y;
  float side=.51+(.61-.28*rain)*max(dot(n,sunVector),0.);
  float mode=floor((finish.w+.1)/16.);
  float seed=mod(floor(finish.w+.5),16.);
  vec2 cell=floor(bays.xy);
  float idx=mod(seed+5.*(cell.x+cell.y),12.);
  float fade=smoothstep(.4,1.,max(span.x,span.y));
  float intensity=mix(fract(idx*.37),.51,fade);
  float occupied=mix(step(.57,intensity),.39,fade);
  vec3 paint=pow(finish.rgb,vec3(2.2));
  float cap=step(bays.w,y);
  ${farSnow('paint','1.-step(.5,n.y)')}
  float floors=step(0.,y)*(1.-cap);
  float band=strip(y,.51,.585,span.y)*floors;
  float pane=strip(x,bays.z,.5,span.x)*band;
  vec3 glass=vec3(.048,.082,.121)*(.65+.8*intensity);
  vec3 light=vec3(0.);
  if(mode<2.){
    // Group loggias by a physical four-bay span. A short end wall and a
    // commercial facade both retain the plain opening grid.
    float stack=strip((x+mod(seed,4.))*.25,.206,.5,span.x*.25)*mode;
    stack*=smoothstep(.66,1.4,y)*(1.-cap);
    float apron=strip(y,.27,.257,span.y);
    paint*=1.-.12*stack-.31*cap;
    pane=max(pane,stack*band*1.42);
    paint=mix(paint,vec3(.61,.594,.542),stack*apron);
    paint=mix(paint,glass,min(.92,pane));
    paint*=mix(.86,1.,intensity);
  }else if(mode==2.||mode==8.){
    float centre=mode==2.?1.-smoothstep(2.0,2.44,abs(x-6.5)):0.;
    float metal=1.-strip(x,.928,.5,span.x)*strip(y,.935,.5,span.y);
    float balcony=strip(y,.337,.21,span.y)*centre;
    vec3 curtain=mix(vec3(.023,.049,.09),vec3(.165,.258,.41),smoothstep(0.,12.,y));
    paint=mix(curtain*(.81+.22*intensity),vec3(.53,.59,.63),metal*.53);
    paint=mix(paint,vec3(.78,.785,.745),balcony);
    pane=centre*band*1.21*strip(x,.82,.5,span.x);
    occupied=.91;
    light=vec3(.08,.36,1.)*smoothstep(12.82,12.99,y);
  }else if(mode==9.){
    paint=mix(paint,glass,pane);
    occupied*=.23;
  }else if(mode==3.||mode==4.){
    pane=strip(y,.54,.52,span.y)*floors*strip(x,.88,.5,span.x);
    occupied*=mode==3.?.10:.54;
    paint=mix(paint,glass,pane*.96);
  }else{
    pane=mode==7.?0.:band*.65;
    paint=mix(paint,glass,min(.92,pane));
    paint*=mix(.86,1.,intensity);
    occupied*=.14;
    if(mode==6.)light=vec3(.075,.36,1.)*step(.77,y);
    if(mode==7.)light=vec3(.035,.13,.45);
  }
  float night=pow(1.-daylight,1.65);
  vec3 wall=paint*side*mix(.68,1.,smoothstep(-1.,4.,y));
  vec3 color=aerialVeil(wall,horizonHaze(haze,location,d),daylight,rain,d);
  color+=(light+vec3(.68,.319,.113)*pane*occupied)*night*exp(-.00042*d);
  gl_FragColor=vec4(color,visibility);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
