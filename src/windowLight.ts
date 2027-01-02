import {device} from './deviceProfile.ts'
import {shellReflection} from './newYear/skyGlow.ts'
import {glassMotion} from './trafficGlass.ts'
import {skyInGlass} from './windowDressing.ts'

// Keep extended interior parallax and probe reflection ranges on desktop only
// so handheld GPUs do not double fragment work on distant apartment windows.
const roomNear=device.mobile?27:38,roomFar=device.mobile?47:68
const reflNear=device.mobile?38:52,reflFar=device.mobile?64:86

// The emission atlas stores a pane mask in alpha, including unlit windows.
// Frames, doors, number plates and condenser fans share the same draw call.
export const windowLight=`
  float pane=lightsAtGlass.a*paneCoverage;
  vec3 viewDelta=cameraPosition-sitePos;
  // The texture footprint follows the whole bay. A long lens can fill the
  // screen with a distant facade just as a close camera can.
  vec2 footprint=fwidth(vMapUv)*vec2(512.,256.);
  // Use the same coated surface for street captures and distant sky.
  const float paneF0=.07;
  float frontReflectance=.18;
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
    if(roomCode.z>.5&&day<1.){
      // After closing a shop goes dark or leaves one night lamp at the back.
      float habit=floor(roomCode.z/16.);
      float spare=habit<1.5?.05:habit<2.5?.17:.34*smoothstep(1.,.1,abs(fract(vMapUv.x)-.72)*2.4);
      insideShop*=mix(mix(spare,1.,shopLit(roomCode.z)),1.,day);
    }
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
  bool dwelling=roomCode.x>0.;
  vec3 bulb=vec3(1.);
  if(pane>.01&&(dwelling||roomCode.y==0.&&roomCode.z>0.&&vMapUv.x<=2.)){
    // The lamp map owns which flats are lit. Give each its own lamp at any
    // distance: most tungsten, a third energy savers, some coloured curtains.
    // Public buildings keep a few rooms lit after hours, under cold tubes.
    float seed=floor(roomCode.z+.5),pick=fract(seed*.381966),dim=fract(seed*.731);
    if(dwelling)bulb=(pick<.17?vec3(.64,1.19,5.1):pick<.36?vec3(.87,1.09,2.41):
      pick<.44?vec3(.62,.9,.75):pick<.52?vec3(1.02,.6,.62):vec3(1.,.94,.98))*(.22+1.1*dim*dim);
    else bulb=fract(seed*.619)<.36?mix(vec3(1.,1.,1.1),vec3(.62,1.13,3.7),step(.4,pick))*(.3+.8*dim):vec3(.012);
    if(dwelling){
      // Switch occupied flats at separate evening hours, with some
      // night owls still awake after midnight. Morning follows daylight.
      float onset=17.4+3.7*fract(seed*.573);
      float bedtime=22.3+4.8*fract(seed*.413);
      float hour=shopHour<12.?shopHour+24.:shopHour;
      float awake=smoothstep(onset,onset+.08,hour)*(1.-smoothstep(bedtime,bedtime+.08,hour));
      bulb*=mix(.12,1.,max(awake,step(.81,fract(seed*.763))));
    }
    if(!dwelling){
      float evening=smoothstep(.2,1.2,emissive.r);
      bulb=mix(vec3(1.),bulb,evening);
      outgoingLight-=totalEmissiveRadiance*(1.-bulb);
      totalEmissiveRadiance*=bulb;
    }
  }
  if(dwelling && pane>.01 && festivalTime>0.){
    float rise=fract(floor(roomCode.z+.5)*.3571)*.72;
    float welcome=smoothstep(rise,rise+.24,festivalTime);
    vec3 glow=vec3(.54,.31,.12)*welcome*pane;
    bulb+=glow;
    outgoingLight+=glow*.46;
  }
  if(dwelling && pane>.01 && rangeToGlass>=${roomFar}.){
    outgoingLight+=totalEmissiveRadiance*(bulb-1.);
    totalEmissiveRadiance*=bulb;
  }
  if(roomCode.x>0. && pane>.01 && rangeToGlass<${roomFar}.){
    vec3 facing=transformDirectionByInverseViewMatrix(normal,viewMatrix);
    vec3 insideRoom=roomInterior(fract(glassUv*4.),viewDelta,facing,rangeToGlass);
    float frontal=clamp(dot(normalize(viewDelta),facing),0.,1.);
    float weight=pane*(1.-smoothstep(${roomNear}.,${roomFar}.,rangeToGlass))*smoothstep(.06,.42,frontal);
    vec3 unlit=outgoingLight-totalEmissiveRadiance;
    float brightness=clamp(dot(unlit,vec3(.2126,.7152,.0722)),.005,.33);
    float day=1.-smoothstep(.01,1.1,emissive.r);
    float seed=floor(roomCode.z+.5);
    // Net curtain and window sill in front of the projected room, by day only.
    vec2 netUv=fract(glassUv*4.);
    float weave=1.+.13*sin(netUv.x*roomCode.x*.9+seed)*(1.-smoothstep(12.,30.,rangeToGlass));
    vec3 daily=mix(insideRoom,vec3(.4,.44,.48)*weave,netCurtain(seed)*.62);
    daily=mix(daily,vec3(.07,.1,.045),sillLife(netUv,seed)*.8);
    vec3 lamp=bulb*1.28*(.14+insideRoom*2.2);
    vec3 ambient=mix(insideRoom*(.01+brightness*.56),daily*(.215+brightness*.56),day);
    float clear=.63+.32*fract(seed*.241)-.27*smoothstep(.15,.6,-normalize(viewDelta).y);
    totalEmissiveRadiance*=mix(bulb,lamp,weight);
    outgoingLight=mix(unlit,ambient,weight*clear)+totalEmissiveRadiance;
  }
  float rangeFade=1.-smoothstep(${reflNear}.,${reflFar}.,rangeToGlass);
  float laneDist=distance(sitePos.xz,vec2(0.,-145.));
  float fixedWeight=ready*(1.-smoothstep(29.,53.,laneDist));
  float coverage=max(fixedWeight,streetReady)*rangeFade*pane;
  if(coverage>.01){
    vec3 N=transformDirectionByInverseViewMatrix(normal,viewMatrix);
    vec3 toEye=normalize(viewDelta);
    vec3 ray=reflect(-toEye,N);
    float edge=1.-clamp(dot(toEye,N),0.,1.);
    // The same opening seed survives streaming. Slight variations in
    // polishing affect sharpness without adding screen-space grain.
    float polish=roomCode.x>0.?fract(floor(roomCode.z+.5)*.619):.5;
    float mip=vMapUv.x>2.?.12:mix(.08,.94,polish);
    // Filter small or strongly foreshortened windows. The fixed probes
    // have twice the linear resolution of the street captures.
    mip+=smoothstep(6.,26.,max(footprint.x,footprint.y))*.94;
    vec3 local=vec3(0.);
    if(fixedWeight>0.){
      local=N.x>.72?textureLod(laneSky,ray,mip+1.).rgb:
        N.z<-.68?textureLod(frontSky,ray,mip+1.).rgb:textureLod(yardSky,ray,mip+1.).rgb;
    }
    if(streetReady>0. && fixedWeight<1.){
      vec3 street=textureLod(streetSky,streetRay(sitePos-streetCenter,ray),mip).rgb;
      if(streetMix<1.){
        vec3 previous=textureLod(lastSky,streetRay(sitePos-lastCenter,ray),mip).rgb;
        street=mix(previous,street,streetMix);
      }
      local=mix(street,local,fixedWeight);
    }
    if(vMapUv.x>2.&&rangeToGlass<26.&&glassCount>0)
      local=mix(local,inTraffic(local,sitePos,ray,false),1.-smoothstep(18.,26.,rangeToGlass));
    // The probe already includes weather and sky. Only displace unlit
    // colour, with a stronger reflection at grazing incidence.
    // Four interfaces in double glazing give R(n)=n*R/(1+(n-1)*R).
    // With the coating this reflects about 23% at normal incidence.
    float edge2=edge*edge;
    float surfaceR=mix(paneF0,1.,edge2*edge2*edge);
    float fresnel=vMapUv.x>2.?mix(frontReflectance,.93,edge2*edge2):4.*surfaceR/(1.+3.*surfaceR);
    // The outer surface is neutral. The light returning through the
    // glass carries a subtle green cast that disappears at grazing angles.
    vec3 reflected=festivalReflection(ray,.08)+local*mix(vec3(.89,.985,.96),vec3(1.),fresnel);
    float reflection=coverage*fresnel;
    outgoingLight=mix(outgoingLight,reflected*recessShade+totalEmissiveRadiance,reflection);
  }
  ${skyInGlass}
  // throughShop replaces the whole base shading with the shop interior.
  // Keep moving headlights and streetlamps on the outside of the glass.
  // Where no street capture is available, retain the sky highlight too.
  if(vMapUv.x>2.){
    outgoingLight+=recessShade*(reflectedLight.directSpecular+
      (1.-coverage)*reflectedLight.indirectSpecular);
  }
  #include <opaque_fragment>`


// Approximate nearby streets with a finite enclosure. Blend back to an
// uncorrected direction before panes reach the sphere's boundary.
export const projection=`
  ${shellReflection}
  uniform float festivalTime;
  ${glassMotion}
  vec3 streetRay(vec3 offset,vec3 ray){
    float q=dot(offset,ray);
    float t=sqrt(max(.01,q*q+900.-dot(offset,offset)))-q;
    vec3 projected=normalize(offset+max(.1,t)*ray);
    return mix(ray,projected,.82*(1.-smoothstep(14.,28.,length(offset))));
  }`
