// One coordinate per bay keeps light pools aligned across the detailed shell,
// distant silhouette and virtual image. The warm/cool cadence is approximate.
export const spillwayLight=`
vec3 floodlight(float bay,float y){
  float edge=abs(fract(bay+.5)-.5);
  float high=smoothstep(15.,40.,y);
  float cone=1.-smoothstep(.03,.48-.29*high,edge);
  float amber=mod(floor(bay+.5),2.);
  vec3 lamp=mix(vec3(.018,.21,1.18),vec3(1.,.51,.055),amber);
  float wash=(.012+.988*cone)*(.13+.87*high)*(1.-smoothstep(40.,49.,y));
  return lamp*wash+vec3(.31,.19,.07)*cone*smoothstep(43.,48.,y)*(1.-smoothstep(48.,50.,y));
}
`
