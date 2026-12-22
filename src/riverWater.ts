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
export const bankAngles={value:new Float32Array(128)}
// Beyond this radius only the horizon is guaranteed to render water.
// Its depth carries no reflection tag, so local reflections must end here.
export const waterOverlapEnd=274
export const riverWater=`
uniform float bankAngles[${bankAngles.value.length}];
float bankReflection(vec2 direction,float rise){
  float bins=float(${bankAngles.value.length});
  float index=fract(atan(direction.y,direction.x)*.159154943+1.)*bins;
  int i=int(index);
  float ridge=mix(bankAngles[i],bankAngles[(i+1)%${bankAngles.value.length}],fract(index));
  return smoothstep(0.,.016,ridge)*(1.-smoothstep(ridge-.018,ridge+.018,rise));
}

vec3 riverWater(vec2 p,float d,float seconds,float altitude){
  // On a grazing view, an axis aligned with the wind can remain sharp
  // for kilometres. Filter both swells by the full world-space footprint.
  vec2 shear=sin(vec2(dot(p,vec2(.26,.17)),dot(p,vec2(-.19,.34)))+seconds*vec2(.42,-.37));
  vec2 phase=vec2(dot(p,vec2(.38,1.72))+seconds,dot(p,vec2(1.19,-.64))-.79*seconds);
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  float band=1.-smoothstep(.35,2.45,footprint);
  float wave=dot(sin(phase+shear*2.35),vec2(.005,.004))*band;
  vec3 sky=mix(vec3(.14,.235,.32),vec3(.19,.27,.33),smoothstep(320.,1850.,d));
  float rise=(cameraPosition.y-altitude)/max(d,1.);
  float bank=bankReflection(p-cameraPosition.xz,rise+wave*5.);
  return mix(sky,vec3(.069,.106,.103),bank*.82)+wave*1.55;
}
vec3 aerialVeil(vec3 color,vec3 haze,float daylight,float rain,float d){
  color*=mix(.065,1.,daylight)*(1.-.37*rain);
  // Ease out of the near-water overlap before separating the far banks.
  // Here rain is the overcast flag. Mist and rain use the local fog alone.
  float farAir=daylight*smoothstep(${waterOverlapEnd}.,1700.,d);
  float extinction=.000235+farAir*mix(.000035,.000115,rain);
  vec3 tint=mix(vec3(.86,.84,.8),vec3(.8,.85,.98),farAir);
  return mix(color,haze*tint,1.-exp(-extinction*d));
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
    float fresnel=.02+.98*pow(1.-facing,5.);
    float rise=(cameraPosition.y-terrainPosition.y)/max(1.,reach);
    float bank=bankReflection(st-cameraPosition.xz,mix(rise,reflected.y,.54))*riverLight.x;
    // Long low waves reflect wooded banks. Steeper facets catch the sky.
    vec3 skyTint=fogColor*mix(vec3(.45,.69,.93),vec3(.26,.5,.85),smoothstep(0.,.4,reflected.y));
    vec3 bankTint=vec3(.056,.092,.082)*mix(.07,1.,riverLight.z);
    vec3 mirror=mix(skyTint,bankTint,bank);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,mirror,water*(.11+.69*fresnel));
  }
  if(overlap>0.){
    gl_FragColor.rgb=mix(gl_FragColor.rgb,aerialVeil(river,fogColor,riverLight.z,riverLight.w,reach),overlap);
  }
  #include <tonemapping_fragment>
`
