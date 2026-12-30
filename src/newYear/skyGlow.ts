import {Vector4} from 'three'

// The six launch sectors repeat at 60 degrees. Fold the reflected view into
// one sector and project the brightest shell onto the moving surface.
export const skyGlow={festivalTime:{value:0},shellLight:{value:new Vector4(0,0,0,0)},shellArc:{value:new Vector4()}}
export const shellReflection=`
uniform vec4 shellLight,shellArc;
vec3 festivalReflection(vec3 ray,float roughness){
  if(shellLight.w<=0. || ray.y<-.04)return vec3(0.);
  float dx=mod(atan(ray.x,ray.z)-shellArc.x+.523599,1.047198)-.523599;
  vec2 uv=vec2(dx,(ray.y-shellArc.y)/(1.+roughness*3.));
  float d=length(uv);
  float ring=abs(d-shellArc.z);
  float streak=pow(.5+.5*cos(atan(uv.y,uv.x)*29.+d*7.),3.);
  float bloom=exp(-d*9.)*.32+exp(-ring*(89.-roughness*53.))*(.16+streak);
  return shellLight.rgb*shellLight.w*bloom;
}`
