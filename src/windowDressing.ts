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
  // Every casement hangs at its own angle, both leaves apart.
  vec3 hungPane(vec3 N,float seed,float leaf){
    vec2 hang=fract(vec2(seed*.377+leaf*.41,seed*.619+leaf*.27))-.5;
    return normalize(N+.13*vec3(hang.x*N.z,hang.y*.8,-hang.x*N.x));
  }
  // By day a net curtain, or a lit room behind clean glass, returns far more
  // light than an empty hole. Measured on the August 2016 street photos: flat
  // windows L* 30..45, stairs 22..25, the palace curtain wall 36..40 (b* -6).
  // Every caller scales these by daylight, so lit evening windows keep theirs.
  float netCurtain(float seed){
    float kind=fract(seed*.557+.13);
    return kind<.42?0.:.3+.62*fract(seed*.283);
  }
  // Pots and jars on the sill, clipped below the first third of the sash.
  float sillLife(vec2 uv,float seed){
    float x=uv.x*9.+seed;
    float top=.13+.085*sin(x)+.06*sin(x*2.7+1.3)+.03*sin(x*7.1);
    return step(.68,fract(seed*.449))*(1.-smoothstep(top-.02,top+.03,uv.y));
  }
  // Tulle hung along a whole glazed wall. It ignores the quad, which can span
  // six metres: folds, panels and the odd gap are laid out in metres.
  vec3 hallCurtain(float along,float up,float seed){
    float fine=1.-smoothstep(.05,.2,fwidth(along));
    float cell=floor(along/1.23+seed*.37);
    float mood=fract(sin(cell*12.9898+seed*78.233)*43758.5453);
    float folds=sin(along*19.+2.2*sin(along*2.9+seed))+.5*sin(along*43.+seed);
    vec3 net=vec3(.235,.27,.305)*(.72+.56*mood)*(1.+.2*folds*fine);
    float open=step(.9,mood);
    return mix(net,vec3(.03,.034,.038),open*.85)*(1.-.4*smoothstep(.72,.96,up));
  }
  // Albedo behind the glass. uv spans the opening including its frame.
  vec3 dressedPane(vec2 uv,float seed,vec2 px,bool home,float daylight){
    float deep=fract(seed*.731);
    vec3 inner=vec3(.013,.0155,.017)*(.45+2.1*deep*deep)*(.7+.75*uv.y);
    inner+=daylight*vec3(.052,.058,.068)*(.55+.9*fract(seed*.863))*(.8+.4*uv.x);
    inner=mix(inner,vec3(.045,.066,.03),daylight*sillLife(uv,seed)*.8);
    float reach=curtainReach(seed);
    vec3 linen=mix(vec3(.82,.76,.65),vec3(.74,.8,.82),fract(seed*.27));
    float dye=fract(seed*.613);
    if(dye>.87)linen=dye>.95?vec3(.36,.11,.07):dye>.91?vec3(.47,.33,.13):vec3(.2,.27,.2);
    // Different lengths of rolled fabric leave the lower sash open.
    float rail=.19+fract(seed*.193)*.72;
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
    // Daylight behind the pane is bluer than the lamp the cloth was tuned for.
    linen*=mix(vec3(1.),vec3(.8,.88,.98),daylight);
    inner=mix(inner,vec3(.33,.365,.4)*folds,daylight*netCurtain(seed)*.72);
    inner=mix(inner,linen*.8*folds,max(sheer,.92*cloth));
    float drop=shut*smoothstep(rail-max(.012,px.y),rail+max(.012,px.y),uv.y);
    float slats=(1.-smoothstep(.012,.04,px.y))*.15*sin(uv.y*132.);
    vec3 shade=mix(vec3(.47,.36,.24),vec3(.72,.77,.78),fract(seed*.83));
    inner=mix(inner,shade*(.85+slats),drop);
    inner*=mix(.49,1.22,smoothstep(.12,.84,fract(seed*.419)));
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
    float daylight=1.-smoothstep(.01,1.1,emissive.r);
    // The projected room owns the nearest housing windows.
    float dressed=home||roomCode.y>0.?smoothstep(18.,40.,length(cameraPosition-sitePos)):1.;
    vec2 sash=fract(glassUv*4.);
    vec3 behind;
    if(bare){
      vec3 facing=transformDirectionByInverseViewMatrix(normalize(vNormal),viewMatrix);
      float along=dot(sitePos.xz,vec2(facing.z,-facing.x));
      behind=vec3(.014,.0165,.018)*(.6+1.5*fract(seed*.731));
      // Stairs are dim and dusty, glazed balconies store things and dry washing.
      vec3 dim=vec3(.046,.047,.049);
      if(roomCode.y>0.){
        float shelf=sin(along*4.3+sitePos.y*.7)*sin(along*1.7+sitePos.y*2.1);
        // The sill runs behind multiple panes. Anchor the hanging fabric to
        // the balcony span, not each mullion, and leave the returns clear.
        float span=mix(roomCode.y,roomCode.z,sash.x)/255.;
        float fold=.7+.18*sin(along*27.)+.12*sin(along*13.);
        float drape=smoothstep(.45,.54,sin(sitePos.y*.19+along*.29)+span*.75);
        dim=mix(vec3(.03,.043,.06),vec3(.27,.224,.172),smoothstep(.1,.5,shelf)*(1.-smoothstep(.55,.9,sash.y)));
        dim=mix(dim,vec3(.48,.44,.37)*fold,drape*smoothstep(.05,.32,span));
      }else if(roomCode.w<-.5){
        dim=hallCurtain(along,sash.y,seed);
      }
      // The quad's colour tints solar glass. What stands behind keeps its own:
      // a dark tint multiplied into a dim stairwell left it black at noon.
      dim/=max(vColor.rgb,vec3(.1));
      behind=mix(behind,dim,daylight);
    }else behind=dressedPane(sash,seed,pixel,home,daylight);
    // Balcony frames and unheated stair glazing age independently of
    // the rooms behind them. Keep a continuous shadow under the top rail.
    if(bare&&roomCode.w>-.5){
      float dust=fract(seed*.7549);
      float head=smoothstep(.68,.99,sash.y);
      behind*=mix(vec3(.37,.44,.51),vec3(1.84,1.62,1.32),dust)*(1.-.62*head);
    }
    // Old painted timber next to replaced white plastic.
    float wood=paintedTimber(seed,bare?.32:home?.36:.2);
    vec3 paint=mix(vec3(bare?1.:1.25+.3*daylight),mix(vec3(.26,.155,.1),vec3(.42,.35,.27),fract(seed*.91)),wood);
    surface.rgb*=mix(paint,vec3(1.),lightsAtGlass.a);
    surface.rgb=mix(surface.rgb,behind,lightsAtGlass.a*dressed);
  }
`

// Where the local probes do not reach, reflect the sky the material has
// already looked up. An imagined roofline across the street cuts it off, so
// upper floors mirror the sky and lower ones the shaded side. Every casement
// hangs at a slightly different angle, which breaks the line between panes.
export const skyInGlass=`
  float skyAhead=1.;
  #ifdef USE_ENVMAP
  float unprobed=pane-coverage;
  if(vMapUv.x<=1. && unprobed>.01){
    vec3 N=transformDirectionByInverseViewMatrix(normal,viewMatrix);
    vec3 toEye=normalize(viewDelta);
    float seed=floor(roomCode.z+.5);
    float leaf=step(.5,fract(glassUv.x*4.));
    vec3 ray=reflect(-toEye,hungPane(N,seed,leaf));
    float across=42./max(.2,length(ray.xz));
    vec3 there=-viewDelta+ray*across;
    vec2 at=sitePos.xz+ray.xz*across;
    float roofs=11.+5.5*sin(at.x*.043+at.y*.031)+2.3*sin(at.x*.19-at.y*.16)+.8*sin(at.x*.83+at.y*.71);
    float sky=smoothstep(-.9,.9,there.y-roofs);
    float edge=1.-clamp(dot(toEye,N),0.,1.);
    float edge2=edge*edge;
    float surfaceR=mix(paneF0,1.,edge2*edge2*edge);
    float fresnel=4.*surfaceR/(1.+3.*surfaceR);
    // The lookup is blurred. Break it into bright cloud and deep blue.
    float cloud=.5+.5*sin(at.x*.027+2.*sin(at.y*.021+there.y*.05));
    // Old single panes, stairs and balcony glazing are dusty and uneven.
    bool housed=roomCode.x>0.;
    float clean=housed?1.-.5*paintedTimber(seed,.36):roomCode.y>0.?.6:.8;
    vec3 grey=vec3(dot(radiance,vec3(.2126,.7152,.0722)));
    vec3 above=mix(radiance*1.3,grey*3.6,smoothstep(.45,.95,cloud));
    // Below the roofline: sunlit plaster opposite, broken by tree crowns.
    float trees=smoothstep(-.35,.35,sin(at.x*.31+1.7*sin(at.y*.23))+.6*sin(at.y*.47+there.y*.9)-.09*there.y);
    float noon=1.-smoothstep(.01,1.1,emissive.r);
    vec3 street=mix(grey*vec3(.86,.81,.72),radiance*vec3(.25,.31,.19),trees);
    vec3 mirrored=mix(mix(radiance*vec3(.2,.21,.17),street,noon),mix(above,mix(above,grey*1.4,.6),noon),sky);
    // This replaces the plain highlight, which veiled every pane in grey.
    outgoingLight-=reflectedLight.indirectSpecular*unprobed;
    outgoingLight=mix(outgoingLight,mirrored*recessShade+totalEmissiveRadiance,unprobed*fresnel*clean);
    skyAhead=mix(1.,sky,unprobed);
  }
  #endif
  #if NUM_DIR_LIGHTS > 0
  // Neither the street capture nor the blurred lookup holds the sun. Leaves
  // hang at their own angles, so a few panes at a time catch it. The light that
  // reached the glass already carries the shadow map and the reveal, and a
  // shaded window never sparkles.
  vec3 beam=directionalLights[0].color;
  float power=max(beam.r,max(beam.g,beam.b));
  if(vMapUv.x<=1. && pane>.01 && power>.5){
    vec3 N=transformDirectionByInverseViewMatrix(normal,viewMatrix);
    vec3 key=transformDirectionByInverseViewMatrix(directionalLights[0].direction,viewMatrix);
    float seed=floor(roomCode.z+.5),leaf=step(.5,fract(glassUv.x*4.));
    vec3 ray=reflect(-normalize(viewDelta),hungPane(N,seed,leaf));
    float glint=pow(max(dot(ray,key),0.),140.);
    float arrived=reflectedLight.directDiffuse.g*PI/max(beam.g*diffuseColor.g*max(dot(N,key),.02),1e-4);
    float clean=roomCode.x>0.?1.-.5*paintedTimber(seed,.36):roomCode.y>0.?.6:.8;
    // Small panes would flicker as they cross pixels.
    float steady=1.-smoothstep(10.,40.,max(footprint.x,footprint.y));
    // The sum stays below the bloom threshold of 1.1.
    vec3 shine=beam/power*(glint*skyAhead*.55*smoothstep(.3,.9,arrived)*smoothstep(.5,2.5,power)*steady*pane*clean);
    outgoingLight+=min(shine,max(vec3(0.),1.-outgoingLight));
  }
  #endif
`
