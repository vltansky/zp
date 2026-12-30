// The warm pool sits between dark ribs. Blue spill runs along the return,
// rather than replacing every second lamp. Shared by both LODs and water.
export const spillwayLight=`
vec3 floodlight(float bay,float y){
  float u=fract(bay),edge=min(u,1.-u);
  float high=smoothstep(14.,40.,y);
  float wash=(.045+.955*high*high)*(1.-smoothstep(40.,46.,y));
  float pool=exp(-8.*(u-.58)*(u-.58));
  float rim=smoothstep(.065,.17,edge);
  float lamp=.9+.16*cos(1.73*floor(bay));
  vec3 gold=vec3(4.5,1.43,.16)*pool*rim*wash*lamp;
  vec3 blue=vec3(.048,.037,.39)*exp(-68.*(u-.16)*(u-.16))*(.14+.86*high);
  float arch=smoothstep(43.,48.4,y)*(1.-smoothstep(48.4,50.,y));
  return gold+blue+vec3(.61,.25,.053)*arch;
}
`
