// Use the same geographic signal on every LOD. Only the existing turf
// component is eligible. The institute's photo-matched lawn must also win
// over a satellite cell that includes the adjoining roof and path.
export const lawnTone=`
 float turf=smoothstep(.22,.72,m.r)*(1.-smoothstep(.03,.3,max(m.g,m.b)))*(1.-sich)*(1.-lawn);
 float greenIndex=(sceneColor.a-.5)*photoWeight;
 vec3 summer=vec3(1.-.36*greenIndex,1.+.49*greenIndex,1.-.34*greenIndex);
 ground*=mix(vec3(1.),summer,turf);
`

// The ground mask has eight or three texels per metre. Read a common
// world-space footprint in the mip chain for the soft edge of a walkway.
export const lawnDetail=`
 float cover=turf*(1.-smoothstep(37.,105.,camDist));
 float campusGrass=lawn*smoothstep(.55,.86,m.r)*(1.-smoothstep(.03,.25,max(m.g,m.b)));
 float living=0.;
 // Roads and walks take nothing from the turf detail. Keep the pixels beside
 // it, because lawnRelief reads the slope of 'living' across neighbours.
 if(fwidth(cover)>0.||cover>0.||campusGrass>0.){
 float density=float(textureSize(map,0).x)/130.;
 vec3 nearby=textureLod(map,vMapUv,log2(density)+.86).rgb;
 float edge=smoothstep(.06,.51,max(nearby.g,nearby.b));
 vec3 clods=textureGrad(soil,st*mat2(.353,-.24,.24,.353),stDx*mat2(.353,-.24,.24,.353),stDy*mat2(.353,-.24,.24,.353)).rgb;
 float sodMix=(noiseVal.g-.068)*8.6+(clods.r-.088)*3.3+(earth.g-.112)*.91;
 living=smoothstep(.23,.76,.59+greenIndex*.4+sodMix-edge*.31);
 vec3 grassColor=mix(ground*vec3(.77,1.02,.78),leafDust*vec3(.84,1.14,.82),.32);
 vec3 dust=mix(earth*vec3(.93,1.04,1.12),leafDust*vec3(1.29,.94,.83),.33);
 ground=mix(ground,mix(dust,grassColor,living)*clamp(.60+clods.g*5.9,.6,1.5),cover*.83);
// Couple the soil colour and the density of short leaves. The low frequency
// component survives mipmapping into the street, the fine clods fade first.
 float verdure=clamp(.57+greenIndex*.84,0.,1.);
 float growth=smoothstep(.018,.123,noiseVal.g*.66+clods.r*.34);
 float thatch=smoothstep(.045,.16,leafDust.g*.72+earth.r*.28);
 float stressed=clamp(.8-verdure*.62-growth*.22+edge*.37,0.,1.);
 vec3 fresh=ground*vec3(.78,1.09,.69);
 vec3 straw=mix(ground*vec3(1.08,.82,.72),earth*vec3(1.22,1.02,.83),.26);
 vec3 grassTint=mix(fresh,straw,stressed);
 grassTint*=clamp(.50+.55*growth+.36*thatch,.56,1.38);
 ground=mix(ground,grassTint,cover*.86);
 float soilRim=smoothstep(.23,.86,edge+.48*(thatch-.55));
 ground=mix(ground,dust*vec3(.83,.78,.71),cover*soilRim*(.71-.24*verdure));
 // The mixes above average three scans into one even tone. The grain of the
 // wear scan, already read twice at 5 and 20 cm, stands in for tufts and the
 // gaps between them. Bring back the leaf scan's own contrast, straw where the turf dried
 // out and the brown litter that the scan already holds.
 float tuft=.55*smoothstep(.66,1.36,2.*tarWide.r)+.45*smoothstep(.6,1.4,2.*tar.r);
 float blade=clamp(leafDust.g*8.5,.3,2.3);
 ground*=mix(1.,blade*mix(.38,1.62,tuft),cover*.85);
 float parched=smoothstep(.42,.72,macro+(tuft-.5)*.5)*(1.-.6*verdure);
 ground=mix(ground,vec3(.185,.15,.082)*mix(.45,1.55,tuft)*mix(1.,blade,.8),cover*parched*.6);
 float litter=smoothstep(1.05,1.5,leafDust.r/max(leafDust.g,.01));
 ground=mix(ground,vec3(.17,.105,.052),cover*litter*.45);
 // Preserve the tended institute lawn. Its archived photo shows bright
 // blades along the stairs even though this pixel includes the portico.
 ground*=mix(vec3(1.),vec3(1.2,1.41,.94)*(.78+.37*growth+.16*thatch),campusGrass);
 }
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
