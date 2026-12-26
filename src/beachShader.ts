// Cyan is reserved for the surveyed sand polygons. Keep the same
// world-space grain across page borders and all three detail levels.
export const beachTint=`
 float beachWeight=smoothstep(.48,.94,min(groundMask.g,groundMask.b)-groundMask.r);
 vec2 beachUV=st/2.34;
 vec3 grainsBeach=sampleScan(scans,beachUV,4.);
 float sandNoise=texture(scans,vec3(st*.096,4.)).r;
 float densityBeach=float(textureSize(map,0).x)/130.;
 vec3 tide=textureLod(map,vMapUv,log2(densityBeach)+2.65).rgb;
 float swash=smoothstep(.008,.23,tide.r*(1.-tide.g)*tide.b+noiseVal.g*.059);
 vec3 golden=grainsBeach*vec3(.89,.78,.73)*(.69+sandNoise*.93);
 float drift=smoothstep(.04,.22,groundMask.g-groundMask.b);
 golden=mix(golden,golden*vec3(.45,.43,.41),max(swash,drift));
 // Broken ribbons of fine detritus between the wet grains. Keep the
 // small flecks out of the distance where they shimmer during motion.
 float wrack=groundNoise(st*2.4)*.38+groundNoise(st*17.)*.62;
 golden*=1.-drift*(.31+.57*smoothstep(.54,.71,wrack)*(1.-smoothstep(9.,23.,camDist)));
 surf=mix(surf,golden,beachWeight);
 shade=mix(shade,1.,beachWeight*.8);
`

export const beachRelief=`
 vec2 sandBump=sampleScan(normals,beachUV,2.).rg-.5;
 grain=mix(grain,sandBump*1.24,beachWeight);
`
