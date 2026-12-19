// The emission atlas stores a pane mask in alpha, including unlit windows.
// Frames, doors, number plates and condenser fans share the same draw call.
export const windowLight=`
  float pane=lightsAtGlass.a*paneCoverage;
  vec3 viewDelta=cameraPosition-sitePos;
  // The texture footprint follows the whole bay. A long lens can fill the
  // screen with a distant facade just as a close camera can.
  vec2 footprint=fwidth(vMapUv)*vec2(512.,256.);
  float frontReflectance=.115;
  if(vMapUv.x>2.){
    vec3 facing=transformDirectionByInverseViewMatrix(normal,viewMatrix);
    float level=clamp(log2(max(1.,max(footprint.x,footprint.y)*.91)),0.,4.);
    float filmBit=step(16386.,vMapUv.x);
    vec2 shopUv=vMapUv-vec2(filmBit*16384.,0.);
    float sizeCode=floor(shopUv.x)-2.;
    float span=mod(sizeCode,256.)*.1;
    float height=floor(sizeCode/256.)*.1;
    float day=1.-smoothstep(.02,1.,emissive.r);
    float cabinet=(1.-smoothstep(1.6,2.6,span))*(1.-smoothstep(2.1,2.5,height));
    float dining=floor(vMapUv.y)==6.?smoothstep(3.,6.,span)*mix(.23,1.,smoothstep(2.25,2.75,height)):0.;
    frontReflectance+=.23*cabinet-.063*dining;
    vec3 insideShop=throughShop(shopUv,viewDelta,facing,level);
    if(filmBit>.5){
      // Leave the hinged door and upper transom clear. The film cuts
      // the view inside without erasing reflections on the outer pane.
      vec2 metres=fract(shopUv)*vec2(span,height);
      float frost=smoothstep(1.35,1.39,metres.x)*(1.-smoothstep(1.27,1.30,metres.y));
      insideShop=mix(insideShop,vec3(.48,.54,.53)*(.26+.74*day),frost*.94);
    }
    // Small street cabinets catch the sky. The deeper dining room sits
    // behind solar glazing. Preserve the lamps when the sun has set.
    insideShop*=mix(vec3(1.),vec3(.18,.32,.38),dining*day);
    totalEmissiveRadiance=insideShop*emissive*vec3(.3,.36,.42);
    outgoingLight=insideShop*(.60-.35*min(1.,emissive.r))+totalEmissiveRadiance;
    pane=1.;
  }
  float rangeToGlass=length(viewDelta);
  if(roomCode.x==0. && roomCode.y>0. && pane>.01){
    // One warm source behind all sashes, falling off towards the
    // returns. Retain the atlas mask so the frame itself stays dark.
    vec2 uv=fract(vMapUv*4.);
    float across=mix(roomCode.y,roomCode.z,clamp((uv.x-.096)/.348,0.,1.))/255.;
    float room=1.-smoothstep(.08,.49,abs(across-.39));
    float top=1.-smoothstep(.7,.96,uv.y);
    float spill=.085+.61*room*top;
    outgoingLight-=totalEmissiveRadiance*(1.-spill);
    totalEmissiveRadiance*=spill;
  }
  if(roomCode.x>0. && pane>.01 && rangeToGlass<47.){
    vec3 facing=transformDirectionByInverseViewMatrix(normal,viewMatrix);
    vec3 insideRoom=roomInterior(fract(glassUv*4.),viewDelta,facing,rangeToGlass);
    float frontal=clamp(dot(normalize(viewDelta),facing),0.,1.);
    float weight=pane*(1.-smoothstep(27.,47.,rangeToGlass))*smoothstep(.06,.42,frontal);
    vec3 unlit=outgoingLight-totalEmissiveRadiance;
    float brightness=clamp(dot(unlit,vec3(.2126,.7152,.0722)),.005,.33);
    float day=1.-smoothstep(.01,1.1,emissive.r);
    float seed=floor(roomCode.z+.5);
    float choice=fract(seed*.381966);
    // The existing lamp map owns occupancy. Vary its warm cast and
    // throughput per dwelling without spilling light onto the frames.
    vec3 tint=choice<.17?vec3(.64,1.19,5.1):choice<.49?vec3(.87,1.09,2.41):vec3(1.,.94,.98);
    vec3 lamp=tint*(.56+.49*fract(seed*.731))*(.13+insideRoom*2.1);
    vec3 ambient=insideRoom*(.01+.153*day+brightness*.56);
    float clear=.63+.32*fract(seed*.241)-.27*smoothstep(.15,.6,-normalize(viewDelta).y);
    totalEmissiveRadiance*=mix(vec3(1.),lamp,weight);
    outgoingLight=mix(unlit,ambient,weight*clear)+totalEmissiveRadiance;
  }
  float rangeFade=1.-smoothstep(48.,92.,length(viewDelta));
  float laneDist=distance(sitePos.xz,vec2(0.,-145.));
  float fixedWeight=ready*(1.-smoothstep(29.,53.,laneDist));
  float coverage=max(fixedWeight,streetReady)*rangeFade*pane;
  if(pane>.01){
    vec3 N=transformDirectionByInverseViewMatrix(normal,viewMatrix);
    // Real glass panes are never perfectly coplanar. Per-pane micro-tilt breaks
    // flat uniform reflections across adjacent bays and upper stories.
    vec2 paneCell=floor(vMapUv*4.)+floor(sitePos.xz*.45+sitePos.y*.33);
    vec2 paneSeed=fract(sin(vec2(dot(paneCell,vec2(127.1,311.7)),dot(paneCell,vec2(269.5,183.3))))*43758.5453)-.5;
    vec3 paneUp=vec3(0.,1.,0.);
    vec3 paneRight=normalize(cross(paneUp,N+vec3(0.,0.,.0001)));
    vec3 tiltedN=normalize(N+paneRight*(paneSeed.x*.052)+paneUp*(paneSeed.y*.042));
    vec3 toEye=normalize(viewDelta);
    vec3 ray=reflect(-toEye,tiltedN);
    float edge=1.-clamp(dot(toEye,tiltedN),0.,1.);
    float fresnel=vMapUv.x>2.?mix(frontReflectance,.96,pow(edge,3.8)):.24+.68*pow(edge,3.1);
    if(coverage>.01){
      vec3 local=vec3(0.);
      if(fixedWeight>0.){
        local=N.x>.72?textureLod(laneSky,ray,1.05).rgb:
          N.z<-.68?textureLod(frontSky,ray,1.05).rgb:textureLod(yardSky,ray,1.05).rgb;
      }
      if(streetReady>0. && fixedWeight<1.){
        float mip=vMapUv.x>2.?.08:.52;
        vec3 street=textureLod(streetSky,streetRay(sitePos-streetCenter,ray),mip).rgb;
        if(streetMix<1.){
          vec3 previous=textureLod(lastSky,streetRay(sitePos-lastCenter,ray),mip).rgb;
          street=mix(previous,street,streetMix);
        }
        local=mix(street,local,fixedWeight);
      }
      // The probe already includes weather and sky. Only displace unlit
      // colour, with a stronger reflection at grazing incidence.
      float sky=smoothstep(.04,.46,ray.y);
      vec3 reflected=mix(local,vec3(dot(local,vec3(.2126,.7152,.0722))),.18+.14*sky);
      reflected*=vec3(.9,.97,1.05)*(1.+sky*.52);
      float reflection=coverage*fresnel;
      outgoingLight=mix(outgoingLight,reflected*recessShade+totalEmissiveRadiance,reflection);
    }else{
      // Distant panes outside probe radius still catch sky-gradient Fresnel sheen.
      float skyGrad=smoothstep(-.05,.55,ray.y);
      vec3 farSky=mix(vec3(.12,.15,.19),vec3(.46,.62,.84),skyGrad)*(1.-smoothstep(.02,1.,emissive.r));
      outgoingLight=mix(outgoingLight,farSky+totalEmissiveRadiance,pane*fresnel*.36);
    }
  }
  #include <opaque_fragment>`


// Approximate nearby streets with a finite enclosure. Blend back to an
// uncorrected direction before panes reach the sphere's boundary.
export const projection=`
  vec3 streetRay(vec3 offset,vec3 ray){
    float q=dot(offset,ray);
    float t=sqrt(max(.01,q*q+900.-dot(offset,offset)))-q;
    vec3 projected=normalize(offset+max(.1,t)*ray);
    return mix(ray,projected,.82*(1.-smoothstep(14.,28.,length(offset))));
  }`
