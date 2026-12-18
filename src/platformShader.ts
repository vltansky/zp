// These coordinates use the road-facing axis at each stop, not the
// Sobornyi Avenue axis. Keep distance filtering outside divergent branches.
export const platformColor=`
 vec2 padRelief=vec2(0.);
 vec2 padPixel=fwidth(st);
 if(m.b>.33 && fade>0. && customBlock<.99){
   for(int j=0;j<padCount;j+=3){
     vec4 origin=padRows[j],ext=padRows[j+1],detail=padRows[j+2];
     mat2 axes=mat2(origin.z,origin.w,-origin.w,origin.z);
     vec2 pos=(st-origin.xy)*axes;
     float edge=ext.z-pos.y;
     float limit=min(ext.x-abs(pos.x),min(edge,pos.y+ext.y));
     if(limit<-.06)continue;
     float amount=smoothstep(-.06,.07,limit)*smoothstep(.33,.65,m.b)*fade*(1.-customBlock);
     vec2 dir=vec2(pos.x,edge);
     vec2 pitch=mix(vec2(.60,.40),vec2(.205,.103),ext.w);
     vec2 uv=dir/pitch;
     uv.x+=mod(floor(uv.y),2.)*.5*ext.w;
     vec2 delta=fract(uv)-.5;
     vec2 mm=(.5-abs(delta))*pitch;
     float seam=min(mm.x,mm.y);
     float px=max(.0001,max(padPixel.x,padPixel.y));
     float close=1.-smoothstep(.12,.54,px/pitch.y);
     float bevel=(1.-smoothstep(.003,.009+px*.45,seam))*close;
     vec2 id=floor(uv);
     vec2 seed=tileShift(id);
     float stoneValue=mix(.14,dot(exposed,vec3(.29,.58,.13)),.54);
     float repaired=smoothstep(.64,.94,tileShift(floor(dir/vec2(1.8,1.6))).y);
     float value=(.935+.1*roughPatch+.078*repaired)*(1.+(seed.y-.5)*close*.25);
     vec3 surfaceTone=mix(vec3(1.19,1.14,1.09),vec3(1.13,1.07,1.),ext.w);
     float brick=detail.x*(1.-smoothstep(.81-px,.81+px,edge));
     surfaceTone=mix(surfaceTone,vec3(1.23,.713,.596),brick);
     vec3 finish=stoneValue*surfaceTone*value;
     float canopy=detail.y>0.?1.-smoothstep(-.14,.58,max(abs(pos.x)-detail.y,abs(pos.y)-.92)):0.;
     float bench=detail.z*(1.-smoothstep(.09,.74,length(vec2(max(abs(pos.x)-1.53,0.),pos.y+.39))));
     float dust=1.-smoothstep(.02,.28,edge);
     float worn=(1.-smoothstep(.2,1.08,abs(edge-1.05)))*(.3+roughPatch*.7);
     finish*=1.-.34*bevel-.20*dust-.105*canopy-.18*bench+.087*worn;
     foot=mix(foot,finish,amount);
     vec2 lip=sign(delta)*vec2(1.,-1.)*(mm.x<mm.y?vec2(1.,0.):vec2(0.,1.));
     padRelief=axes*lip*bevel*.184*amount;
   }
 }
`
