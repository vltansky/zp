// World-anchored triangular blending borrows the idea of stochastic tiling.
// Offset only, so the normal maps retain the same frame of reference. Sample
// with the unshifted derivatives to avoid bright seams at triangle boundaries.
export const scanSampling=`
uniform highp sampler2DArray scans, normals;
uniform sampler2D streetWear;
vec2 tileShift(vec2 p){
  vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.xx+h.yz)*h.zy);
}
vec3 sampleScanGrad(highp sampler2DArray source,vec2 uv,float layer,vec2 dx,vec2 dy){
  vec2 p=vec2(uv.x-uv.y*.57735,uv.y*1.1547)*1.43;
  vec2 a=floor(p),f=fract(p);
  float side=step(1.,f.x+f.y);
  vec2 corner=a+vec2(side);
  // The vertex opposite each axis switches on the upper half.
  vec2 w=mix(f,1.-f.yx,side);
  vec3 weights=vec3(1.-w.x-w.y,w.x,w.y);
  weights*=weights;
  weights/=dot(weights,vec3(1.));
  return weights.x*textureGrad(source,vec3(uv+tileShift(corner),layer),dx,dy).rgb
    +weights.y*textureGrad(source,vec3(uv+tileShift(a+vec2(1.,0.)),layer),dx,dy).rgb
    +weights.z*textureGrad(source,vec3(uv+tileShift(a+vec2(0.,1.)),layer),dx,dy).rgb;
}
vec3 sampleScan(highp sampler2DArray source,vec2 uv,float layer){
  return sampleScanGrad(source,uv,layer,dFdx(uv),dFdy(uv));
}`

export const roadShader=`
 float fade=microFade;
 vec3 wear=vec3(0.);
 vec2 mapUvDx=dFdx(vMapUv),mapUvDy=dFdy(vMapUv);
 // 2.3 m per repeat keeps the scanned chips near 2 cm. At 3.5 m they looked
 // like fallen petals.
 vec2 laneUV=st*mat2(.3585,.2355,-.2355,.3585);
 vec2 stoneUV=laneUV*.407;
 vec2 laneDx=stDx*mat2(.3585,.2355,-.2355,.3585),laneDy=stDy*mat2(.3585,.2355,-.2355,.3585);
 vec2 stoneDx=laneDx*.407,stoneDy=laneDy*.407;
 vec3 aggregate=vec3(0.);
 vec3 exposed=vec3(0.);
 vec3 leafDust=vec3(0.);
 vec3 earth=vec3(0.);
 float roughPatch=0.;
 float bandWear=0.;
 float spall=0.;
 float resurfaced=0.;
 vec3 bitumen=road;
 vec3 agedPaving=foot;
 float loose=max(0.,1.-m.r-m.g-m.b);
 vec3 soilPatch=dry;
 vec3 gravel=dry;
 // Keep leafDust/earth alive on turf until lawnDetail finishes fading at 105 m.
 if(fade>0.||(m.r>.22&&(camDist<105.||lawn>0.))){
   leafDust=textureGrad(scans,vec3(st*.54,3.),stDx*.54,stDy*.54).rgb*vec3(.34,.53,.43);
   earth=textureGrad(scans,vec3(st*.42,2.),stDx*.42,stDy*.42).rgb*vec3(.69,.78,1.26);
 }
 // Skip fine road/paving scan lookups once high-frequency wear sub-pixels out.
 if(fade>0.){
   wear=textureGrad(streetWear,vMapUv,mapUvDx,mapUvDy).rgb;
   // Clean turf shows neither scan. The worn yard mixes both into its verges.
   if(m.g+m.b>.002||wear.r+wear.g>0.||(camDist<38.&&length(st-vec2(80.,-300.))<320.)){
     aggregate=sampleScanGrad(scans,laneUV,0.,laneDx,laneDy)*vec3(1.52,2.07,2.87);
     // Three blended copies of the slab scan put a ghost web over the streets.
     // Pure asphalt takes its mean instead and saves the three reads.
     exposed=vec3(.143,.141,.132);
     if(m.g<.8||m.r+m.b>.02)exposed=sampleScanGrad(scans,stoneUV,1.,stoneDx,stoneDy)*vec3(.79,1.,1.34);
   }
   float gritVar=clamp(.42+aggregate.g*5.,.48,1.46);
   roughPatch=smoothstep(.123,.221,noiseVal.g*.8+.37*earth.g);
   float gritEdge=wear.g*clamp(.32+7.*earth.b,.39,1.);
   // The least detailed setting switches to the middle page at 130 m
   // from its centre. Fade tracks before the closest possible page corner.
   bandWear=wear.r*gritVar*(1.-smoothstep(23.,38.,camDist));
   bitumen=mix(road*1.19,aggregate,.51);
   bitumen=mix(bitumen,exposed,.18+.25*roughPatch);
   // Keep aggregate visible between polished wheel tracks and collect
   // loose fines at the shoulder without another texture lookup.
   float fines=clamp((aggregate.g-.12)*1.9,-.13,.16);
   bitumen*=1.-.36*bandWear-.4*gritEdge+fines*(1.-.65*bandWear);
   bitumen+=vec3(.066,.046,.024)*gritEdge*(1.-damp);
   // Dark broken cores and exposed stone at the lip share the existing grit mask.
   spall=smoothstep(.71,.89,wear.g+clamp(aggregate.g,-.08,.08))*(1.-smoothstep(22.,38.,camDist));
   bitumen=mix(bitumen,bitumen*.48+exposed*.12,spall);
   bitumen+=gritEdge*roughPatch*vec3(.052,.042,.031);
   // Blue describes the binder only on asphalt. Suppress it under painted
   // lines and at paver/soil transitions. A continuous response keeps thin
   // repairs visible through filtered mobile masks without a bright grit rim.
   resurfaced=wear.b*smoothstep(.51,.88,m.g-max(m.r,m.b));
   bitumen*=1.-resurfaced*(1.-.17*roughPatch)*vec3(.42,.39,.36);
   // The shared red and green mask survives minification. Blue separates
   // the recessed core from chipped aggregate along the perimeter.
   float broken=smoothstep(.49,.75,min(wear.r,wear.g))*(1.-smoothstep(22.,38.,camDist));
   float bowl=smoothstep(.10,.54,wear.b);
   vec3 lip=bitumen*1.45+exposed*.38;
   vec3 pit=bitumen*.18+aggregate*.017;
   bitumen=mix(bitumen,mix(lip,pit,bowl),broken);
   road=mix(road,bitumen,fade*(1.-customBlock*.78));
   vec3 paverColor=mix(tile,vec3(dot(tile,vec3(.3,.59,.11))),.76)*vec3(1.05,1.,.97);
   float reserved=max(max(plaza,boulevard),poliak);
   float plainWalk=(1.-reserved)*(1.-customBlock);
   // Preserve the lighter paving on the station forecourt. The default
   // walk mix suggests age without treating every slab like broken cement.
   float apron=1.-smoothstep(44.,66.,length(st-vec2(5763.,6104.)));
   foot=mix(foot,mix(foot*.99,exposed*1.17,.39-.23*apron),plainWalk*fade);
   foot=mix(foot,paverColor,wear.b*plainWalk*fade);
   foot*=1.-.57*gritEdge*fade*plainWalk;
   // Grey small-format paving between the Sobornyi 196 shop wall and the stop.
   vec2 shopAxis=(st-vec2(840.29,111.81))*mat2(.7947,.607,-.607,.7947);
   float retailWalk=1.-smoothstep(0.,.42,max(abs(shopAxis.x-37.43)-37.4,abs(shopAxis.y-2.85)-2.88));
   float blocks=max(retailWalk,wear.r*plainWalk);
   if(walkway&&(blocks>0.||poliak>0.)){
     vec3 smallTile=paverTone(textureGrad(stonePath,camber/2.65,camberDx/2.65,camberDy/2.65).rgb);
     vec3 paving=vec3(dot(smallTile,vec3(.34,.55,.11)))*vec3(1.29,1.23,1.16);
     agedPaving=mix(paving,exposed*1.22,.28+.14*roughPatch);
     // Subtle patches of repaired paving break up long tiled promenades.
     // Keep the joints in the existing texture and fade repairs with the blocks.
     vec2 alley=camber-vec2(dot(vec2(1204.35,389.57),vec2(.78,.626)),dot(vec2(1204.35,389.57),vec2(-.626,.78)));
     float strip=(1.-smoothstep(14.,17.,abs(alley.x)))*step(-225.,alley.y)*step(alley.y,1.);
     if(strip>0.){
       vec2 patchId=floor((alley+.27*noiseVal.rg)/vec2(.67,.56));
       float repair=smoothstep(.54,.92,tileShift(patchId).x);
       agedPaving*=mix(vec3(1.),vec3(1.02,.98,.97)*(.99+.17*(roughPatch-.5)-.095*repair),strip);
     }
     foot=mix(foot,mix(agedPaving,mix(paving,exposed,.09),retailWalk),blocks*fade*.95);
   }
   soilPatch=mix(dry*1.55,earth,.56);
   gravel=mix(exposed*.77,aggregate,.45)*gritVar;
   soilPatch=mix(soilPatch,gravel,wear.g);
   soilPatch=mix(soilPatch,earth*vec3(2.03,2.16,2.23),wear.b);
   dry=mix(dry,soilPatch*(1.-bandWear*.26),fade*(1.-customBlock));
   ground=mix(ground,mix(leafDust,ground*1.06,.46),fade*(1.-customBlock)*.75);
   // Break up the ruler-straight boundary only inside the filtered fringe.
   float hard=clamp(m.g+m.b,0.,1.);
   float rim=4.*hard*(1.-hard)*fade*(1.-max(water,marking));
   float chip=rim*clamp((earth.r-.127)*2.9,-.18,.18)*(1.-customBlock);
   m.gb=clamp(m.gb+chip*m.gb,0.,1.);
   // A worn stripe exposes asphalt, not the white RGB mask beneath it.
   // Keep the island artwork intact and fade grain before it shimmers.
   float fleck=smoothstep(.07,.18,aggregate.g*.62+earth.g*.38);
   float tyreWear=wear.r*fade;
   float missing=clamp(.12+(1.-fleck)*(.46+.34*tyreWear)+roughPatch*.14,0.,.88);
   // Paint leaves in chips: bare aggregate shows through where it is highest.
   missing=clamp(missing*.55+.5*smoothstep(.56,.68,tar.r)+.45*(1.-smoothstep(.36,.44,tar.r)),0.,.9);
   // Tyres lift flakes on crossings. Apply opacity only once, including
   // on thin, filtered edges where a second factor leaves a bright outline.
   float flakes=smoothstep(.42,.70,missing+.18*tyreWear);
   float scuff=mix(missing,flakes,.62*(1.-smoothstep(.025,.13,roadPixel)))*fade*(1.-customBlock);
   m=mix(m,vec3(0.,1.,0.),scuff*marking);
   marking*=1.-scuff;
 }
`

export const roadNormals=`
 // Reuse gradients computed in roadShader; skip fine normal scans past fade.
 float roadWeight=fade*(1.-customBlock)*clamp(m.g+m.b+loose*.75,0.,1.);
  if(roadWeight>0.){
   vec2 chips=sampleScanGrad(normals,laneUV,0.,laneDx,laneDy).rg-.5;
   // Worn tire tracks burnish micro-aggregate peaks, sharpening grazing highlights.
   chips*=1.-.42*clamp(bandWear,0.,1.);
   vec2 stone=vec2(0.);
   if(m.b>.002)stone=sampleScanGrad(normals,stoneUV,1.,stoneDx,stoneDy).rg-.5;
   vec2 rough=mat2(.835,.549,-.549,.835)*mix(chips*mix(.78,.38,damp),stone*.92,m.b);
   grain=mix(grain,rough,roadWeight);
  }`
