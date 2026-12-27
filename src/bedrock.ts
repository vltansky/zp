// Project the same coarse scan across terrain and separate boulders.
// The oblique projection stretches stains down the faces while keeping
// their water marks fixed through detail switches.
const u='vec3(.086,.032,.051)',v='vec3(-.051,-.047,.086)'
export const shoreUV=`vec2(dot(bankPoint,${u}),dot(bankPoint,${v}))`
export const shoreFinish=`
 // When a face lies along the projection ray, a single scan line
 // stretches across it. The existing triplanar sample has no blind axis.
 float incidence=abs(dot(bankNormal,normalize(cross(${u},${v}))));
 float vein=mix(bankGrain,rockFleck.g,smoothstep(.08,.38,incidence));
 float stain=smoothstep(.083,.17,vein);
 float crust=smoothstep(.158,.24,vein);
 float dryEdge=smoothstep(14.54,14.96,bankPoint.y+.36*(stain-.74)+.14*crust);
 float bankGrey=dot(bankColor,vec3(.25,.63,.12));
 vec3 washed=mix(bankColor,vec3(bankGrey),.76)*vec3(.79,.89,.94);
 bankColor=mix(washed,bankColor,.78*dryEdge*stain);
 bankColor*=mix(vec3(.57,.62,.59),vec3(1.),stain)+.19*crust;
 bankColor*=mix(.43,1.,dryEdge);
`

// Project along the steepest axis instead of stretching a flat UV grid
// up the banks. All three projections share the same world origin.
export const bedrockColor=`
 vec3 faceNormal=normalize(cross(dFdx(terrainPosition),dFdy(terrainPosition)));
 vec3 weightsRock=pow(abs(faceNormal),vec3(4.));
 weightsRock/=max(.001,dot(weightsRock,vec3(1.)));
 vec3 rp=terrainPosition/4.73;
 rp.y+=.29*rp.x-.14*rp.z;
 vec3 rawRock=texture(scans,vec3(rp.zy,5.)).rgb*weightsRock.x
    +texture(scans,vec3(rp.xz,5.)).rgb*weightsRock.y
    +texture(scans,vec3(rp.xy,5.)).rgb*weightsRock.z;
 float rockSlope=1.-abs(faceNormal.y);
 float mineral=smoothstep(.24,.79,stoneCover+rockSlope*.67+noiseVal.r*.87-.14);
 // On surveyed headlands the DEM rounds off the exposed faces. Keep
 // granite visible where the surveyed stone mask and local slope agree.
 float northIsland=smoothstep(-3960.,-3820.,st.x)*(1.-smoothstep(-2350.,-2190.,st.x))
    *smoothstep(-1580.,-1510.,st.y)*(1.-smoothstep(25.,170.,st.y));
 float graniteFace=smoothstep(.19,.72,stoneCover)*smoothstep(.025,.33,rockSlope);
 mineral=max(mineral,northIsland*graniteFace*.91);
 mineral*=smoothstep(.15,.54,m.r)*(1.-smoothstep(.09,.47,max(m.g,m.b)));
 float lum=dot(rawRock,vec3(.25,.63,.12));
 vec3 bankPoint=terrainPosition;
 vec3 bankNormal=faceNormal;
 float bankGrain=rawRock.g;
 vec3 rockFleck=texture(scans,vec3(${shoreUV},5.)).rgb;
 float banding=(.39+.69*smoothstep(.033,.23,noiseVal.g+rawRock.g*.78))
    *1.17;
 vec3 bankColor=mix(rawRock,vec3(lum),.59)*vec3(1.14,1.04,1.13)*banding;
 ${shoreFinish}
 surf=mix(surf,bankColor,mineral);
 shade=mix(shade,1.,mineral);
`

export const bedrockNormal=`
 vec2 rx=texture(normals,vec3(rp.zy,3.)).rg-.5;
 vec2 ry=texture(normals,vec3(rp.xz,3.)).rg-.5;
 vec2 rz=texture(normals,vec3(rp.xy,3.)).rg-.5;
 vec3 fissure=vec3(0.,rx.y,rx.x)*weightsRock.x+vec3(ry.x,0.,ry.y)*weightsRock.y
    +vec3(rz,0.)*weightsRock.z;
 normal=normalize(mix(normal,mat3(viewMatrix)*normalize(faceNormal+fissure*1.41),mineral*.58));
`

export const stoneWash=`
 // Two different footprints of the same coverage mask break up the
 // waterline without moving the geographic boundary used by walkers.
 vec3 edgeRGB=textureLod(map,vMapUv,log2(float(textureSize(map,0).x)/130.)+.54).rgb;
 float edgeWet=min(edgeRGB.r,edgeRGB.b)-edgeRGB.g;
 float ebb=smoothstep(.21,.62,stoneCover)*smoothstep(.15,.7,edgeWet)*(1.-smoothstep(.68,.97,edgeWet));
 float rippleLip=texture(waves,st*.37+vec2(.005,-.017)*clockSec).r;
 float spray=ebb*water*smoothstep(.44,.64,rippleLip+noiseVal.g*.42);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.53,.5),spray*.53);
`
