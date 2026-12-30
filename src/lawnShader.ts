// The mask blends turf into paving over a quarter of a metre, so every lawn
// ended in a soft ruler line. Cut the blend by noise instead: sods creep over
// the edge and dust runs in between. Total coverage stays the same.
export const lawnRim=`
 float hardEdge=m.g+m.b,edgeSum=m.r+hardEdge;
 if(m.r>.015&&hardEdge>.015&&paint<.02&&edgeSum<1.08&&camDist<55.){
   float rimPixel=max(length(stDx),length(stDy));
   float ragged=groundNoise(st*2.9)*.42+groundNoise(st*9.3)*.36+groundNoise(st*31.)*.22;
   float share=m.r/edgeSum,rimSoft=.09+min(.4,rimPixel*3.);
   float cut=smoothstep(.5-rimSoft,.5+rimSoft,share+(ragged-.5)*1.25);
   cut=mix(share,cut,(1.-smoothstep(28.,55.,camDist))*(1.-smoothstep(1.,1.08,edgeSum)));
   m.r=edgeSum*cut;
   m.gb*=edgeSum*(1.-cut)/hardEdge;
 }
`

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
 float living=0.,trodden=0.,turfRise=0.;
 // Roads and walks take nothing from the turf detail. Keep the pixels beside
 // it, because lawnRelief reads the slope of 'living' across neighbours.
 if(fwidth(cover)>0.||cover>0.||campusGrass>0.){
 float density=float(textureSize(map,0).x)/130.;
 vec3 nearby=textureLod(map,vMapUv,log2(density)+1.32).rgb;
 // A 2.5 m footprint includes bare soil at the shore. Exclude water
 // (red plus blue) and let clumps interrupt the worn fringe below.
 float edge=smoothstep(.025,.46,1.-nearby.r);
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
 float soilRim=smoothstep(.08,.72,edge+edge*(.6-growth)+.48*(thatch-.55));
 ground=mix(ground,dust*vec3(.83,.78,.71),cover*soilRim*(.86-.24*verdure));
 // The mixes above average three scans into one even tone. The grain of the
 // wear scan, already read twice at 5 and 20 cm, stands in for tufts and the
 // gaps between them. Bring back the leaf scan's own contrast, straw where the turf dried
 // out and the brown litter that the scan already holds.
 float tuft=.55*smoothstep(.66,1.36,2.*tarWide.r)+.45*smoothstep(.6,1.4,2.*tar.r);
 float blade=clamp(leafDust.g*8.5,.3,2.3);
 ground*=mix(1.,mix(1.,blade,.65)*mix(.38,1.62,tuft),cover*.85);
 float parched=smoothstep(.42,.72,macro+(tuft-.5)*.5)*(1.-.6*verdure);
 ground=mix(ground,vec3(.185,.15,.082)*mix(.45,1.55,tuft)*mix(1.,blade,.8),cover*parched*.6);
 float litter=smoothstep(1.05,1.5,leafDust.r/max(leafDust.g,.01));
 ground=mix(ground,vec3(.17,.105,.052),cover*litter*.25);
 // Dry August turf is never one carpet: green survives in clumps a step
 // across, and grey dust shows where it was trodden bare. Lush turf stays.
 // Half the city's turf shares its texels with soil, so thin cover counts whole.
 float parchedTurf=smoothstep(0.,.4,cover)*smoothstep(.8,1.05,ground.r/max(ground.g,.001));
 // Patches five metres across still read from the far side of a yard, where
 // the clumps have merged. 'sow' in lawns.ts plants by the same formulas.
 float patchy=groundNoise(st*.21+17.)-.5;
 float clump=groundNoise(st*1.35)*.6+groundNoise(st*3.7+11.)*.4+(tuft-.5)*.22+patchy*.55;
 float bare=smoothstep(.5,.68,groundNoise(st*.58+23.)*.7+groundNoise(st*2.9)*.3+(tuft-.5)*.16);
 float tone=dot(ground,vec3(.2126,.7152,.0722));
 // Between the clumps the turf is sunburnt straw, not brown mud.
 ground=mix(ground,tone*vec3(1.13,1.08,.52),parchedTurf*.62);
 ground=mix(ground,tone*vec3(.72,1.2,.33),parchedTurf*.86*smoothstep(.36,.6,clump));
 ground=mix(ground,vec3(.2,.176,.142)*mix(.62,1.38,tuft),parchedTurf*.7*bare);
 trodden=parchedTurf*bare;
 // Sods stand a few centimetres proud of the hollows between them. Without
 // that shade the lawn reads as a printed carpet.
 float sodPixel=max(length(stDx),length(stDy));
 float hollow=max(cover,campusGrass)*(1.-smoothstep(.05,.17,sodPixel));
 if(hollow>.01){
   float sods=groundNoise(st*5.3)*.62+groundNoise(st*13.7+5.)*.38;
   turfRise=sods*hollow*(1.-.6*trodden);
   ground*=mix(1.,mix(.6,1.36,smoothstep(.3,.7,sods)),hollow);
 }
 // Underfoot the scans end in a blur. Draw single blades: each cell roots two,
 // which point away from the eye as upright ones do, at three heights so they
 // slide over each other. Only the nearest metres pay for it.
 float bladeSize=max(length(stDx),length(stDy))*19.;
 float close=cover*(1.-smoothstep(.16,.62,bladeSize))*(1.-smoothstep(7.,11.,camDist));
 if(close>.01){
   vec3 eye=cameraPosition-terrainPosition;
   vec2 slant=eye.xz/max(eye.y,.4);
   slant*=min(1.,3./max(.01,length(slant)));
   vec3 turfTone=ground*.62;
   float soft=.35*bladeSize+.02;
   for(int i=0;i<3;i++){
     float lift=float(i);
     // Turn every layer its own way, or the rows of cells show as a weave.
     float turn=.61+lift*1.03;
     mat2 spin=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
     vec2 p=spin*(st+slant*(.006+.013*lift))*(23.-3.*lift);
     vec2 id=floor(p),f=p-id-.5;
     float h=groundHash(id);
     vec3 pick=fract(h*vec3(57.31,113.7,291.1));
     for(int k=0;k<2;k++){
       vec2 way=normalize(spin*(-slant*.7)+(pick.xy-.5)*4.2+.001);
       vec2 q=f-(pick.yz-.5)*.56;
       float along=dot(q,way),across=abs(q.x*way.y-q.y*way.x+.5*along*along*(pick.x-.5));
       float ink=1.-smoothstep(-soft,soft,across-.085*(1.-smoothstep(.05,.42,abs(along))));
       ink*=step(max(abs(f.x),abs(f.y)),.49)*step(.22,pick.x)*min(1.,.1/soft);
       turfTone=mix(turfTone,ground*mix(vec3(.75,.85,.7),mix(vec3(1.7,1.95,1.35),vec3(2.5,2.05,1.5),step(.78,pick.z)),(.3+.35*lift)*(.6+.8*pick.y)),ink);
       pick=pick.zxy;
     }
   }
   ground=mix(ground,turfTone,close*(.35+.65*living));
 }
 // Preserve the tended institute lawn. Its archived photo shows bright
 // blades along the stairs even though this pixel includes the portico.
 ground*=mix(vec3(1.),vec3(1.2,1.41,.94)*(.78+.37*growth+.16*thatch),campusGrass);
 }
`

// Bare soil, both open yards and the trodden gaps in a lawn: clods with dark
// gaps, and pale pebbles pressed between them. Needs 'trodden' from lawnDetail.
export const soilDetail=`
 // Yards are grey steppe dust, not orange clay: pale where feet pack it,
 // darker in the damp hollows, with knotgrass creeping in from the sides.
 float yard=smoothstep(.1,.4,loose)*(1.-smoothstep(.05,.3,m.g+m.b))*(1.-water)*(1.-customBlock)*(1.-smoothstep(60.,130.,camDist));
 if(yard>.01){
   float packed=groundNoise(st*.19+41.)*.6+groundNoise(st*.71+13.)*.4;
   float speck=groundNoise(st*2.3+7.)*.55+groundNoise(st*6.1)*.45;
   float dust=dot(dry,vec3(.2126,.7152,.0722));
   vec3 soot=mix(dry,dust*vec3(1.16,.99,.77),.7)*mix(.74,1.36,smoothstep(.3,.7,packed))*mix(.86,1.12,speck);
   float weeds=smoothstep(.5,.66,speck+(.47-packed)*1.1);
   soot=mix(soot,dust*vec3(.76,1.08,.4),weeds*.72);
   dry=mix(dry,soot,yard);
 }
 float soilShare=max(trodden,loose*(1.-smoothstep(.05,.3,m.g+m.b)))*(1.-water)*(1.-customBlock);
 float crumbs=soilShare*(1.-smoothstep(.02,.075,max(length(stDx),length(stDy))));
 if(crumbs>.01){
   float clod=groundNoise(st*17.)*.6+groundNoise(st*41.+9.)*.4;
   float pebble=smoothstep(.84,.92,groundNoise(st*53.+3.))*smoothstep(.45,.6,groundNoise(st*1.7+31.));
   turfRise+=(.55*clod+.9*pebble)*crumbs;
   float grime=mix(.62,1.32,smoothstep(.28,.7,clod));
   ground=mix(ground,mix(ground*grime,vec3(.2,.19,.17),pebble),crumbs*step(.001,trodden));
   dry=mix(dry,mix(dry*grime,vec3(.2,.19,.17),pebble),crumbs*step(.001,loose));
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
 // Sods, clods and pebbles rise about 2 cm.
 vec2 rising=dFdx(_turfRise)*vec2(dy.y,-dy.x)+dFdy(_turfRise)*vec2(-dx.y,dx.x);
 grain+=clamp(-.022*rising*sign(determinantXZ)/max(abs(determinantXZ),.000032),vec2(-.3),vec2(.3));
`
