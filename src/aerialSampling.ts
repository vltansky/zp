// Raster registration follows the Sentinel capture, independent of world bounds.
export const aerialSampling=`
vec2 aerialUV(vec2 p){
  vec2 uv=(p-vec2(-4114.,-3336.))/vec2(11445.,10563.);
  return vec2(uv.x,1.-uv.y);
}
float aerialWeight(vec2 uv){
  vec2 outside=max(-uv,uv-1.)*vec2(11445.,10563.);
  return 1.-smoothstep(0.,55.,max(outside.x,outside.y));
}
`
