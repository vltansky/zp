import {windRipples,waterOverlapEnd} from './riverWater.ts'

// Only the half-float scene buffer carries the >1 water tag. Reconstruct
// the reflection in the existing optics pass, never in the window probes.
// The original water remains visible at screen edges and off-screen misses.
export const mirroredWater=`
${windRipples}
uniform mat4 waterProjection;
uniform sampler2D waves;
uniform float waterTime;
vec3 waterMirror(vec3 p,vec3 color){
  vec3 up=vec3(eyeWorld[0].y,eyeWorld[1].y,eyeWorld[2].y);
  vec3 eye=normalize(p);
  float slope=-dot(up,eye);
  if(slope<.004||slope>.91||p.z< -${waterOverlapEnd}.)return color;
  vec2 xy=(mat3(eyeWorld)*p+eyeWorld[3].xyz).xz;
  // Filter wind from the projected footprint before diverging rays
  // inspect narrow railings. A large displacement turns them into pinholes.
  vec2 wind=windRipples(waves,xy,waterTime,.65);
  vec3 ray=reflect(eye,up);
  vec4 clip=waterProjection*vec4(p+ray*1100.,1.);
  if(clip.w<.01)return color;
  vec2 delta=clip.xy/clip.w*.5+.5-st;
  delta+=wind*vec2(.018,.039)*min(1.,length(delta)*5.);
  float previous=0.;
  float seed=.5+.23*wind.x;
  vec3 base=mix(color,color*vec3(.87,.71,.72),smoothstep(.004,.027,slope)*(1.-smoothstep(140.,${waterOverlapEnd}.,length(p))));
  // Sample evenly along the projected ray. Reciprocal view depth varies
  // linearly in screen space, even looking down from a high bank.
  for(int i=0;i<22;i++){
    float f=(float(i)+.36+.64*seed)/22.;
    vec2 uv=st+delta*f;
    if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))break;
    float travel=1./mix(-1./p.z,1./clip.w,f);
    vec3 q=point(uv);
    float gap=travel+q.z;
    if(gap>0.&&gap<max(13.,travel*.24)&&-q.z> -p.z+.15){
      float lo=previous,hi=f;
      for(int j=0;j<4;j++){
        float mid=(lo+hi)*.5;
        vec3 v=point(st+delta*mid);
        if(-v.z*mix(-1./p.z,1./clip.w,mid)<1.)hi=mid;
        else lo=mid;
      }
      uv=st+delta*hi;
      q=point(uv);
      vec4 sampleColor=texture2D(image,uv);
      if(sampleColor.a<1.4&&dot(q-p,up)>.17&&-q.z> -p.z){
        vec2 border=min(uv,1.-uv);
        // Schlick Fresnel for an air/water interface (IOR 1.333).
        float om=1.-slope;
        float om2=om*om;
        float fresnel=.0204+.9796*(om2*om2*om);
        // Average along the ripple without bringing the water or sky
        // across a silhouette in full. Keep the centre hit dominant.
        // Widen the footprint as the reflected path and wave slope grow.
        // Reject neighbouring hits on a different bank or the sky.
        float rough=clamp(length(wind)*1.7+.003*length(q-p),0.,1.);
        vec2 offset=vec2(.28+wind.x,.85+1.65*rough)/size;
        vec4 a=texture2D(image,uv+offset),b=texture2D(image,uv-offset);
        vec2 dz=abs(vec2(point(uv+offset).z,point(uv-offset).z)-q.z);
        vec2 weights=(1.-smoothstep(.012,.08,dz/max(1.,-q.z)))*
          (1.-step(1.4,vec2(a.a,b.a)))*mix(.12,.28,rough);
        // At night let a narrow lamp spill into the two adjacent wave
        // samples. Limit the peak as a whole so warm lights keep their hue.
        vec3 shoulder=vec3(mix(.75,1.65,night));
        vec3 reflected=sampleColor.rgb*(1.-weights.x-weights.y)+min(a.rgb,shoulder)*weights.x+min(b.rgb,shoulder)*weights.y;
        float peak=max(max(reflected.r,reflected.g),reflected.b);
        float limit=mix(1.65,2.75,night);
        reflected*=limit/max(limit,peak);
        float miss=abs(1.+q.z*mix(-1./p.z,1./clip.w,hi));
        float confidence=1.-smoothstep(.025,.12,miss);
        // Unresolved tilted facets keep the bridge visible from the bank.
        // Fade their contribution on steep views and at grazing incidence.
        float coverage=mix(fresnel,1.,.18*om);
        float strength=coverage*smoothstep(.0,.035,min(border.x,border.y))
          *(1.-smoothstep(140.,${waterOverlapEnd}.,length(p)))*smoothstep(.004,.02,slope);
        return mix(base,reflected*.92,strength*confidence);
      }
    }
    previous=f;
  }
  return base;
}
`
