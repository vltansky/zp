// Work in metres along the Sobornyi axis. The same origin serves both
// sides of a tile boundary. Fade before the 1 px/m ground mask takes over.
export const courtSurface=`
 vec2 yardAxis=st-vec2(19.725,-235.038);
 vec2 laneCoord=vec2(dot(yardAxis,vec2(.58643,-.81)),dot(yardAxis,vec2(.81,.58643)));
 float passage=(1.-smoothstep(8.,21.,abs(laneCoord.y)))*
    (1.-smoothstep(62.,77.,abs(laneCoord.x-65.)));
 // The second service lane (516076217) meets the worn path on the
 // diagonal. Keep the feathering within the length of this straight.
 vec2 backAxis=st-vec2(110.,-361.);
 vec2 backCoord=vec2(dot(backAxis,vec2(.8657,.5005)),dot(backAxis,vec2(-.5005,.8657)));
 float crossLane=(1.-smoothstep(10.,14.,abs(backCoord.y)))*
    (1.-smoothstep(24.,31.,abs(backCoord.x-3.)));
 float courtFade=1.-smoothstep(19.,38.,length(cameraPosition.xz-st));
 vec2 courtRelief=vec2(0.);
 if((passage+crossLane+customBlock+poliak)*courtFade>.001){
   // Small chips and aggregate break up cut patches without extra samplers.
   float sandGrain=clamp(earth.g*4.+aggregate.r*1.8,0.,1.);
   float seamNoise=(sandGrain-.55)*.026+(noiseVal.g-.18)*.12;
   vec2 local=laneCoord+seamNoise*2.9;
   vec2 repairId=floor((local+vec2(1.7,.62))/vec2(8.31,2.71));
   vec2 repairHalf=tileShift(repairId+3.7);
   vec2 repair=abs(mod(local+vec2(1.7,.62),vec2(8.31,2.71))-vec2(4.155,1.355));
   vec2 border=repair-vec2(.51+1.36*repairHalf.y,.26+.43*repairHalf.x);
   float edgeDepth=max(border.x,border.y);
   float stain=passage*courtFade*smoothstep(.74,.95,repairHalf.x);
   float coldSeal=1.-smoothstep(.007,.035,abs(edgeDepth));
   float repairWeight=1.-smoothstep(-.024,.031,edgeDepth);
   road=mix(road,bitumen*vec3(.79,.81,.83),stain*repairWeight);
   road*=1.-stain*coldSeal*(.09+.19*sandGrain);
   // Compacted strips on either verge, with irregular margins and a softer
   // centre. Road, grass and bare earth still follow the real path mask.
   // Both drives are 3.8 m across. Gravel spreads irregularly over the
   // first strip of grass and the crumbled lip of the carriageway.
   float axisDist=min(abs(laneCoord.y)+5.*(1.-passage),abs(backCoord.y)+5.*(1.-crossLane));
   float grainOffset=(sandGrain-.5)*.31+(noiseVal.g-.18)*.66;
   float shoulder=abs(axisDist-2.09+grainOffset);
   float crumbled=(1.-smoothstep(.09,.63,shoulder))*courtFade;
   vec3 gritEdge=mix(gravel,soilPatch,.34+sandGrain*.41);
   ground=mix(ground,gritEdge,crumbled*.91);
   road=mix(road,gritEdge,crumbled*(.32+.48*sandGrain));
   float tufts=(1.-smoothstep(.65,2.35,shoulder))*courtFade;
   ground*=1.+tufts*(sandGrain-.54)*.6;
   shoulder=abs(abs(local.y)-2.63+noiseVal.g*.78);
   float trampled=(1.-smoothstep(.16,.79,shoulder))*passage*courtFade;
   ground=mix(ground,mix(soilPatch,gravel,.28),trampled*.72);
   ground*=1.+(sandGrain-.58)*(.42*passage+.17*customBlock)*courtFade;
   // Individual dry leaves collect by the bench and along the verge.
   // Angle and outline stay fixed in world space as the camera turns.
   vec2 benchAxis=st-vec2(6.,-148.);
   float courtLeaves=(1.-smoothstep(3.,9.,length(benchAxis)))*customBlock;
   float debris=max(tufts,courtLeaves)*(1.-smoothstep(4.,9.,length(cameraPosition.xz-st)));
   if(debris>.01){
     vec2 grid=st/.237;
     vec2 seed=tileShift(floor(grid)+51.3);
     vec2 center=fract(grid)-.5+(seed-.5)*.46;
     vec2 axis=normalize(vec2(seed.y-.5,seed.x-.47)+.0001);
     vec2 vein=vec2(dot(center,axis),dot(center,vec2(-axis.y,axis.x)));
     float radius=abs(vein.x)*3.7;
     float line=abs(vein.y+vein.x*vein.x*.48);
     float rim=line*8.+radius*radius;
     float shape=(1.-smoothstep(.75,1.12,rim))*smoothstep(.76,.91,seed.x)*debris;
     vec3 leafTint=mix(vec3(.097,.065,.019),vec3(.34,.236,.055),seed.y);
     leafTint*=.85+.26*(1.-smoothstep(.004,.024,line));
     ground=mix(ground,leafTint,shape*.75);
     road=mix(road,leafTint,shape*.82);
     foot=mix(foot,leafTint,shape*.82);
   }
   // Short limestone and fired-clay runs around the square. Desaturate
   // replacement units and retain the original paving between them.
   vec2 uv=camber/vec2(.288,.144);
   uv.x+=.5*mod(floor(uv.y),2.);
   vec2 piece=tileShift(floor(uv));
   vec2 bevel=fract(uv)-.5;
   float nearPaver=poliak*(1.-smoothstep(7.,21.,length(cameraPosition.xz-st)));
   vec2 edgeBand=smoothstep(vec2(.445,.411),vec2(.496),abs(bevel));
   vec3 brickTint=mix(vec3(.89,.92,.95),vec3(1.12,1.06,1.04),piece.y);
   vec3 fired=mix(foot,agedPaving,.23)*brickTint;
   float groutLine=max(edgeBand.x,edgeBand.y);
   foot=mix(foot,fired*(1.-.32*groutLine),nearPaver);
   vec2 slope=sign(bevel)*edgeBand;
   courtRelief=vec2(dot(slope,vec2(.78,-.626)),dot(slope,vec2(.626,.78)))*.19*nearPaver*m.b;
 }
`
