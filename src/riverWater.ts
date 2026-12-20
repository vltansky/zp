// Both water passes meet inside the last ring of streamed terrain.
// Share the same world-space ripples and haze through that overlap.
export const riverLight={value:new Float32Array(4)}
export const riverWater=`
vec3 riverWater(vec2 p,float d,float seconds){
  // On a grazing view, an axis aligned with the wind can remain sharp
  // for kilometres. Filter both swells by the full world-space footprint.
  vec2 shear=sin(vec2(dot(p,vec2(.26,.17)),dot(p,vec2(-.19,.34)))+seconds*vec2(.42,-.37));
  vec2 phase=vec2(dot(p,vec2(.38,1.72))+seconds,dot(p,vec2(1.19,-.64))-.79*seconds);
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  float band=1.-smoothstep(.35,2.45,footprint);
  float wave=dot(sin(phase+shear*2.35),vec2(.005,.004))*band;
  return mix(vec3(.101,.192,.228),vec3(.134,.224,.255),smoothstep(320.,1850.,d))+wave;
}
vec3 aerialVeil(vec3 color,vec3 haze,float daylight,float rain,float d){
  color*=mix(.065,1.,daylight)*(1.-.37*rain);
  return mix(color,haze*vec3(.86,.84,.8),1.-exp(-.000235*d));
}
`
// Beyond this radius only the horizon is guaranteed to render water.
// Its depth carries no reflection tag, so local reflections must end here.
export const waterOverlapEnd=274
export const blendRiver=`
  float reach=length(cameraPosition.xz-st);
  float overlap=water*riverLight.x*smoothstep(115.,${waterOverlapEnd}.,reach);
  vec3 river=riverWater(st,reach,riverLight.y);
  if(overlap>0.){
    gl_FragColor.rgb=mix(gl_FragColor.rgb,aerialVeil(river,fogColor,riverLight.z,riverLight.w,reach),overlap);
  }
  #include <tonemapping_fragment>
`
