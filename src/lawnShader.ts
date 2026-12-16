// Use the same geographic signal on every LOD. Only the existing turf
// component is eligible. The institute's photo-matched lawn must also win
// over a satellite cell that includes the adjoining roof and path.
export const lawnTone=`
 float turf=smoothstep(.22,.72,m.r)*(1.-smoothstep(.03,.3,max(m.g,m.b)))*(1.-sich)*(1.-lawn);
 float greenIndex=sceneColor.a-.5;
 vec3 summer=vec3(1.-.36*greenIndex,1.+.49*greenIndex,1.-.34*greenIndex);
 ground*=mix(vec3(1.),summer,turf);
`

// The ground mask has eight or three texels per metre. Read a common
// world-space footprint in the mip chain for the soft edge of a walkway.
export const lawnDetail=`
 float density=float(textureSize(map,0).x)/130.;
 vec3 nearby=textureLod(map,vMapUv,log2(density)+.86).rgb;
 float edge=smoothstep(.06,.51,max(nearby.g,nearby.b));
 vec3 clods=texture2D(soil,vec2(st.x*.353-st.y*.24,st.x*.24+st.y*.353)).rgb;
 float sodMix=(noiseVal.g-.068)*8.6+(clods.r-.088)*3.3+(earth.g-.112)*.91;
 float living=smoothstep(.23,.76,.59+greenIndex*.4+sodMix-edge*.31);
 float cover=turf*(1.-smoothstep(37.,105.,length(cameraPosition.xz-st)));
 vec3 grassColor=mix(ground*vec3(.77,1.02,.78),leafDust*vec3(.84,1.14,.82),.32);
 vec3 dust=mix(earth*vec3(.93,1.04,1.12),leafDust*vec3(1.29,.94,.83),.33);
 ground=mix(ground,mix(dust,grassColor,living)*clamp(.60+clods.g*5.9,.6,1.5),cover*.83);
`

// Follow the high-frequency leaf and earth relief in view space. Bound
// the gradient at grazing angles instead of lighting soil as asphalt.
export const lawnRelief=`
 float relief=mix(earth.g,leafDust.g,living);
 vec2 dx=dFdx(st),dy=dFdy(st);
 float determinantXZ=dx.x*dy.y-dy.x*dx.y;
 vec2 delta=dFdx(relief)*vec2(dy.y,-dy.x)+dFdy(relief)*vec2(-dx.y,dx.x);
 vec2 bladeNormal=-.018*delta*sign(determinantXZ)/max(abs(determinantXZ),.000032);
 grain=mix(grain,clamp(bladeNormal,vec2(-.18),vec2(.18)),cover);
`
