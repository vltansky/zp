import {pools,rainfall} from './wetness.ts'

// Standing water for the ground shader. Everything is procedural: the ground
// already uses nearly all of the 16 fragment samplers WebGL2 guarantees.
// Needs groundHash and groundNoise from surface.ts.
export const puddleUniforms={pools,rainfall}
export const puddleFunctions=`
uniform float pools,rainfall;
// World-anchored basins: the outline never swims, it only grows with 'pools'.
// 'low' lowers the rim along wheel ruts and kerbs, where water collects.
float standingWater(vec2 p,float low,float reach){
  float basin=groundNoise(p*.23+11.)*.44+groundNoise(p*.71+5.)*.36;
  float fine=1.-smoothstep(45.,65.,reach);
  basin+=fine>0.?mix(.1,groundNoise(p*2.3)*.2,fine):.1;
  float rim=.86-.3*pools-low;
  float soft=.028+min(.1,reach*.0011);
  return smoothstep(rim,rim+soft,basin);
}
// Expanding rings, one drop per cell and cycle. A ring stays inside its cell,
// so a single lookup per layer is enough.
vec2 rainRings(vec2 p,float t){
  vec2 slope=vec2(0.);
  for(int i=0;i<3;i++){
    vec2 q=p*(2.1+float(i)*1.3)+float(i)*17.3,cell=floor(q),f=fract(q);
    float seed=groundHash(cell+float(i)*31.);
    float cycle=t*(1.05+.6*seed)+seed*9.;
    float turn=mod(floor(cycle),61.),age=fract(cycle);
    float landed=step(groundHash(cell+turn*1.37+3.),.34+.36*rainfall);
    vec2 d=f-.5-.3*(vec2(groundHash(cell+turn+7.),groundHash(cell+turn+19.))-.5);
    float r=length(d),w=(r-.33*sqrt(age))*46.;
    slope+=landed*d/max(r,.002)*sin(w)*exp(-w*w*.085)*(1.-age)*(1.-age);
  }
  return slope;
}`

// Runs after the film and roughness are known. 'pool' stays in scope for the
// normal stage below.
export const puddleSurface=(ruts:boolean)=>`
 float pool=0.;
 if(pools>0.){
   float reach=length(cameraPosition-terrainPosition);
   float puddleFade=1.-smoothstep(65.,95.,reach);
   // Even the deepest wheel rut must fade out as the last water drains.
   puddleFade*=smoothstep(0.,.1,pools);
   if(puddleFade>0.){
     // Water runs off slopes: full puddles up to 3 %, none past 12 %.
     float level=smoothstep(.9925,.9995,transformDirectionByInverseViewMatrix(normalize(vNormal),viewMatrix).y);
     float low=${ruts?'.05*bandWear+.075*smoothstep(.25,.8,wear.g)':'0.'}-.045*m.b;
     float hardCover=clamp(m.g+.9*m.b+.55*max(0.,1.-m.r-m.g-m.b),0.,1.)*pavedCover*(1.-water);
     if(hardCover*level>.01)pool=standingWater(st,low,reach)*smoothstep(.45,.9,hardCover)*level*puddleFade;
     film=max(film,pool*.96);
     roughnessFactor=mix(roughnessFactor,.035,pool);
     // A thin sheet of slightly silty water over soaked asphalt.
     // White paint still shows through it.
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.5+vec3(.0045,.004,.003),pool${ruts?'*(1.-.8*marking)':''});
   }
 }`
export const puddleNormal=`
 if(film>0.&&rainfall>0.){
   float ringReach=1.-smoothstep(9.,24.,length(cameraPosition-terrainPosition));
   if(ringReach>0.)bump+=rainRings(st,clockSec)*ringReach*min(1.,rainfall)*mix(.05*film,.35,pool);
 }`
