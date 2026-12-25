// The glass atlas paints a blue-grey picture on every pane and the sun lights
// it like plaster. Past the reach of the projected room (27..47 m) a whole
// street therefore had the same mid-grey windows. Here each opening gets a
// nearly black interior, its own curtains or blind and its own frame, all
// from the variant byte already stored per opening (src/roomCodes.ts).

// Shared with the projected room, so a curtain keeps its width on approach.
export const windowDressing=`
  float curtainReach(float seed){
    float habit=fract(seed*.377);
    return habit<.34?.045:habit>.82?.54:.13+fract(seed*.521)*.27;
  }
  float paintedTimber(float seed,float share){return step(1.-share,fract(seed*.147+.31));}
  // Albedo behind the glass. uv spans the opening including its frame.
  vec3 dressedPane(vec2 uv,float seed,vec2 px,bool home){
    float deep=fract(seed*.731);
    vec3 inner=vec3(.013,.0155,.017)*(.45+2.1*deep*deep)*(.7+.75*uv.y);
    float reach=curtainReach(seed);
    vec3 linen=mix(vec3(.82,.76,.65),vec3(.74,.8,.82),fract(seed*.27));
    float dye=fract(seed*.613);
    if(dye>.87)linen=dye>.95?vec3(.36,.11,.07):dye>.91?vec3(.47,.33,.13):vec3(.2,.27,.2);
    float rail=.43+fract(seed*.193)*.43;
    float shut=step(.78,fract(seed*.32));
    float sheer=step(.72,fract(seed*.458))*.42;
    if(!home){
      // Offices and classrooms: blinds at any height, few curtains.
      reach=fract(seed*.377)>.8?reach:.0;
      shut=step(.58,fract(seed*.32));
      sheer*=.5;
    }
    float soft=max(.016,px.x);
    float cloth=1.-smoothstep(-soft,soft,min(uv.x-reach,1.-uv.x-reach*.79));
    float folds=1.+.24*sin(uv.x*61.+seed)*(1.-smoothstep(.012,.05,px.x));
    inner=mix(inner,linen*.8*folds,max(sheer,.92*cloth));
    float drop=shut*smoothstep(rail-max(.012,px.y),rail+max(.012,px.y),uv.y);
    inner=mix(inner,vec3(.62,.58,.52)*(.7+.5*fract(seed*.83)),drop);
    // The lintel and one jamb keep the cloth behind the glass in shade.
    return inner*(1.-.55*smoothstep(.66,.93,uv.y))*(1.-.3*smoothstep(.2,.07,uv.x));
  }
`

// Runs on the atlas sample, before lighting: cloth takes sun and cast shadows.
export const dressedSurface=`
  if(vMapUv.x<=1. && roomCode.z>.5){
    bool home=roomCode.x>0.;
    bool bare=!home&&(roomCode.y>0.||roomCode.z<31.5);
    float seed=floor(roomCode.z+.5);
    // The projected room owns the nearest housing windows.
    float dressed=home||roomCode.y>0.?smoothstep(18.,40.,length(cameraPosition-sitePos)):1.;
    vec2 sash=fract(glassUv*4.);
    vec3 behind=bare?vec3(.014,.0165,.018)*(.6+1.5*fract(seed*.731)):dressedPane(sash,seed,pixel,home);
    // Old painted timber next to replaced white plastic.
    float wood=bare?0.:paintedTimber(seed,home?.44:.2);
    vec3 paint=mix(vec3(bare?1.:1.25),mix(vec3(.26,.155,.1),vec3(.42,.35,.27),fract(seed*.91)),wood);
    surface.rgb*=mix(paint,vec3(1.),lightsAtGlass.a);
    surface.rgb=mix(surface.rgb,behind,lightsAtGlass.a*dressed);
  }
`

// Where the local probes do not reach, reflect the sky the material has
// already looked up. An imagined roofline across the street cuts it off, so
// upper floors mirror the sky and lower ones the shaded side. Every casement
// hangs at a slightly different angle, which breaks the line between panes.
export const skyInGlass=`
  #ifdef USE_ENVMAP
  float unprobed=pane-coverage;
  if(vMapUv.x<=1. && unprobed>.01){
    vec3 N=transformDirectionByInverseViewMatrix(normal,viewMatrix);
    vec3 toEye=normalize(viewDelta);
    float seed=floor(roomCode.z+.5);
    float leaf=step(.5,fract(glassUv.x*4.));
    vec2 hang=fract(vec2(seed*.377+leaf*.41,seed*.619+leaf*.27))-.5;
    vec3 ray=reflect(-toEye,normalize(N+.13*vec3(hang.x*N.z,hang.y*.8,-hang.x*N.x)));
    float across=42./max(.2,length(ray.xz));
    vec3 there=-viewDelta+ray*across;
    vec2 at=sitePos.xz+ray.xz*across;
    float roofs=13.+4.5*sin(at.x*.043+at.y*.031)+2.3*sin(at.x*.19-at.y*.16)+.8*sin(at.x*.83+at.y*.71);
    float sky=smoothstep(-.9,.9,there.y-roofs);
    float edge=1.-clamp(dot(toEye,N),0.,1.);
    float edge2=edge*edge;
    float surfaceR=.04+.96*edge2*edge2*edge;
    float fresnel=4.*surfaceR/(1.+3.*surfaceR);
    // The lookup is blurred. Break it into bright cloud and deep blue.
    float cloud=.5+.5*sin(at.x*.027+2.*sin(at.y*.021+there.y*.05));
    // Old single panes, stairs and balcony glazing are dusty and uneven.
    bool housed=roomCode.x>0.;
    float clean=housed?1.-.5*paintedTimber(seed,.44):roomCode.y>0.?.6:.8;
    vec3 grey=vec3(dot(radiance,vec3(.2126,.7152,.0722)));
    vec3 above=mix(radiance*1.3,grey*3.6,smoothstep(.45,.95,cloud));
    vec3 mirrored=mix(radiance*vec3(.2,.21,.17),above,sky);
    // This replaces the plain highlight, which veiled every pane in grey.
    outgoingLight-=reflectedLight.indirectSpecular*unprobed;
    outgoingLight=mix(outgoingLight,mirrored*recessShade+totalEmissiveRadiance,unprobed*fresnel*clean);
  }
  #endif
`
