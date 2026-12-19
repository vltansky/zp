// GLSL for every vehicle finish. The bright, sharp reflections sit in a clear
// layer above the pigment, so they keep their own smooth normal while the
// metallic grain only bends the light underneath.
export const carVertex=(classic:boolean)=>`
  #include <begin_vertex>
  carAxes=mat3(modelViewMatrix);
  #ifdef USE_INSTANCING
    carAxes=carAxes*mat3(instanceMatrix);
  #endif
  bodyPos=position;
  ${classic?`
    bodyPos=vec3(position.x,position.z,position.y-.24);
    carAxes=mat3(carAxes[0],carAxes[2],carAxes[1]);`:''}
`
export const carVaryings='varying vec3 bodyPos; varying mat3 carAxes;\n'

export const surroundings=`
  uniform samplerCube streetSky,lastSky;
  uniform float streetReady,streetMix;
  float carHash(vec3 p){
    p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
  }
  // The capture is stored in eight bits and clips the sky. Restoring its
  // headroom lets a windscreen catch the sky without lifting the facades.
  vec3 around(vec3 ray,float lod){
    if(streetReady>.5){
      vec3 c=textureLod(streetSky,ray,lod).rgb;
      if(streetMix<1.)c=mix(textureLod(lastSky,ray,lod).rgb,c,streetMix);
      float peak=max(c.r,max(c.g,c.b));
      return c*(1.+1.1*smoothstep(.55,1.,peak));
    }
    // The low preset has no street capture. A soft skyline over the sky dome
    // still gives the panels an edge to bend.
    vec3 c=vec3(.5,.6,.7);
    #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
      c=textureCubeUV(envMap,envMapRotation*vec3(ray.x,max(ray.y,.02),ray.z),.08+.12*lod).rgb*envMapIntensity;
    #endif
    float azimuth=atan(ray.z,ray.x);
    float roof=.17+.05*sin(azimuth*5.)+.035*sin(azimuth*13.+1.);
    float soft=.02+.05*lod;
    vec3 town=c*vec3(.30,.29,.27),ground=c*vec3(.23,.22,.21);
    return mix(mix(ground,town,smoothstep(-.03-soft,soft,ray.y)),c,smoothstep(roof-soft,roof+soft,ray.y));
  }
  vec3 worldRay(vec3 v){return transformDirectionByInverseViewMatrix(v,viewMatrix);}
  float schlick(float f0,float c){return f0+(1.-f0)*pow(clamp(1.-c,0.,1.),5.);}
`

// Trace the view into a plain cabin: seats, a rear bench, a dashboard and the
// glass on the far side. Opaque traffic windows gain depth without a second
// transparent pass over the interior.
export const cabinTrace=`
  float slab(vec3 p,vec3 inv,vec3 a,vec3 b){
    vec3 u=(a-p)*inv,v=(b-p)*inv,lo=min(u,v),hi=max(u,v);
    float near=max(lo.x,max(lo.y,lo.z)),far=min(hi.x,min(hi.y,hi.z));
    return near<far&&far>0.?max(near,0.):1e3;
  }
  vec3 cabinView(vec3 p,vec3 d,vec3 ray,vec3 ambient,float detail){
    vec3 inv=1./(d+vec3(1e-4));
    vec3 lo=vec3(-.66,.42,-1.05),hi=vec3(.66,1.36,1.28);
    p=clamp(p,lo+.01,hi-.01);
    vec3 e=max((lo-p)*inv,(hi-p)*inv);
    float t=min(e.x,min(e.y,e.z));
    vec3 hit=p+d*t;
    vec3 tone=ambient*(e.y<=t+1e-3&&d.y>0.?vec3(.17,.165,.15):vec3(.035));
    bool side=e.x<=t+1e-3;
    float pane=smoothstep(.87,.90,hit.y)*(1.-smoothstep(1.23,1.26,hit.y));
    if(side)pane*=smoothstep(.035,.055,abs(hit.z-.16))*(1.-smoothstep(.76,.80,abs(hit.z-.1)));
    else pane*=1.-smoothstep(.50,.55,abs(hit.x));
    if(e.y<=t+1e-3)pane=0.;
    tone=mix(tone,around(ray,.4)*vec3(.50,.55,.53),pane*.82);
    if(detail<.02)return mix(ambient*.05,tone,.6);
    float s=1e3;
    for(int i=0;i<2;i++){
      float x=i==0?-.33:.33;
      s=min(s,slab(p,inv,vec3(x-.23,.4,.04),vec3(x+.23,.97,.19)));
      s=min(s,slab(p,inv,vec3(x-.12,.99,.08),vec3(x+.12,1.14,.17)));
    }
    s=min(s,slab(p,inv,vec3(-.62,.4,.83),vec3(.62,.93,1.02)));
    float dash=slab(p,inv,vec3(-.65,.4,-1.05),vec3(.65,.87,-.62));
    if(s<t&&s<dash){
      vec3 q=p+d*s;
      tone=ambient*vec3(.105,.098,.09)*(.45+.75*smoothstep(.45,1.1,q.y))*(.86+.14*step(.12,fract(q.x*17.)));
    }else if(dash<t)tone=ambient*vec3(.045)*(1.+1.4*smoothstep(.84,.87,(p+d*dash).y));
    return tone;
  }
`

// Shared by both lobes: how much of the sun reaches this pixel, recovered
// from the diffuse term after the shadow maps have been applied.
export const sunlight=`
  vec3 eye=normalize(vViewPosition);
  float footprint=length(fwidth(bodyPos));
  vec3 sunColor=vec3(0.),sunDir=vec3(0.,1.,0.);
  float lit=0.;
  #if NUM_DIR_LIGHTS>0
    sunDir=directionalLights[0].direction;sunColor=directionalLights[0].color;
    float facing=max(dot(normal,sunDir),0.);
    vec3 full=material.diffuseContribution*sunColor*facing*RECIPROCAL_PI;
    lit=facing>.01?clamp(dot(reflectedLight.directDiffuse,vec3(1.))/max(dot(full,vec3(1.)),1e-4),0.,1.):0.;
  #endif
  vec3 ambientLight=reflectedLight.indirectDiffuse/max(material.diffuseContribution,vec3(.02));
`
export const glint=`
  float glint(vec3 n,vec3 eye,vec3 light,float a){
    float h=max(dot(n,normalize(eye+light)),0.),a2=a*a,q=h*h*(a2-1.)+1.;
    return min(a2/(3.1416*q*q),60.)*.25;
  }
`

export const paintLayer=(gloss:number)=>`
  vec3 pigment=diffuseColor.rgb;
  float peak=max(pigment.r,max(pigment.g,pigment.b)),low=min(pigment.r,min(pigment.g,pigment.b));
  // Silver and graphite were the metallic colours. White and the saturated
  // enamels stayed solid.
  float metallic=(1.-smoothstep(.12,.34,(peak-low)/max(peak,.02)))*(1.-smoothstep(.55,.75,peak));
  float ndv=clamp(dot(normal,eye),0.,1.);
  float height=smoothstep(.1,.66,bodyPos.y);
  float upward=worldRay(normal).y;
  outgoingLight-=reflectedLight.indirectSpecular*.7;
  outgoingLight*=mix(1.,.80,pow(1.-ndv,3.))*mix(1.,mix(.72,1.22,ndv*ndv),metallic);
  outgoingLight*=mix(.58,1.,clamp(height+.4*max(upward,0.),0.,1.))*mix(.62,1.,smoothstep(-.85,-.1,upward));
  float grainFade=metallic*(1.-smoothstep(.0035,.011,footprint));
  if(grainFade>.01){
    // Cells double with distance, so a flake never drops below a pixel.
    float cell=.0011*exp2(ceil(log2(max(footprint*1.1,.0011)/.0011)));
    vec3 id=floor(bodyPos/cell);
    vec3 tilt=vec3(carHash(id),carHash(id+17.3),carHash(id+41.7))-.5;
    vec3 flake=normalize(normal+tilt*.62);
    float sparkle=pow(max(dot(flake,normalize(eye+sunDir)),0.),90.)*lit;
    outgoingLight+=pigment*(sunColor*sparkle*.55+(tilt.x*.24)*ambientLight)*grainFade;
  }
  // Orange peel belongs to the lacquer only and disappears before it aliases.
  vec3 wave=sin(bodyPos.yzx*270.+2.*sin(bodyPos.zxy*143.));
  vec3 lacquer=normalize(normal+wave*.0045*(1.-smoothstep(.0015,.006,footprint)));
  float coatNdv=clamp(dot(lacquer,eye),0.,1.);
  float grime=(1.-smoothstep(.16,.62,bodyPos.y));
  float fresnel=schlick(.055,coatNdv)*${gloss.toFixed(2)}*(1.-.7*grime);
  vec3 bounce=worldRay(reflect(-eye,lacquer));
  vec3 mirror=around(bounce,.35+2.2*grime)*mix(1.,mix(.35,1.,height),step(bounce.y,0.));
  outgoingLight=outgoingLight*(1.-fresnel)+mirror*fresnel;
  outgoingLight+=sunColor*lit*glint(lacquer,eye,sunDir,.035)*fresnel*(1.-grime);
  float speck=carHash(floor(vec3(bodyPos.yz*210.,bodyPos.x*20.)));
  float dust=grime*(.17+.10*speck)*${gloss>.8?'1.':'.7'};
  outgoingLight=mix(outgoingLight,vec3(.40,.35,.28)*(ambientLight*.62+sunColor*lit*.09),dust);
`

export const glassLayer=`
  float ndv=clamp(abs(dot(normal,eye)),0.,1.);
  float fresnel=schlick(.075,ndv);
  vec3 bounce=worldRay(reflect(-eye,normal));
  vec3 mirror=around(bounce,.1);
  vec3 shine=mirror*fresnel+sunColor*lit*glint(normal,eye,sunDir,.02)*fresnel;
  #ifdef OPAQUE
    vec3 into=normalize(-eye*carAxes);
    vec3 behind=cabinView(bodyPos,into,worldRay(-eye),ambientLight+sunColor*.05,1.-smoothstep(.012,.03,footprint));
    outgoingLight=behind*(1.-fresnel)+shine;
  #else
    float film=.24+.05*step(.9,bodyPos.z);
    diffuseColor.a=clamp(film+fresnel,0.,1.);
    outgoingLight=(shine+vec3(.012,.018,.018)*ambientLight*film)/diffuseColor.a;
  #endif
  if(bodyPos.z>.9&&abs(face.x)<.65){
    float line=abs(fract(bodyPos.y*24.)-.5);
    outgoingLight*=1.-.3*(1.-smoothstep(.01,.04+fwidth(bodyPos.y)*9.,line));
  }
`

// Chrome, rubber, plastic and lamp lenses share one draw. The attribute
// holds roughness, metalness, clear-layer strength and lens fluting.
export const fittingLayer=`
  float metal=carFinish.y,rough=carFinish.x;
  vec3 inner=normal;
  float ndv=clamp(dot(normal,eye),0.,1.);
  if(carFinish.w>0.){
    float ribs=1.-smoothstep(.002,.008,footprint);
    inner=normalize(normal+carAxes*vec3(sin(bodyPos.x*430.)*.42*ribs,sin(bodyPos.y*260.)*.16*ribs,0.)/length(carAxes[0]));
  }
  if(metal>.4){
    outgoingLight-=reflectedLight.indirectSpecular;
    vec3 bounce=worldRay(reflect(-eye,inner));
    vec3 tint=mix(diffuseColor.rgb,vec3(1.),pow(1.-ndv,5.));
    outgoingLight+=around(bounce,.2+6.*rough)*tint*metal*(bounce.y<0.?.8:1.);
  }
  if(carFinish.z>0.){
    float fresnel=schlick(.05,ndv)*carFinish.z;
    outgoingLight=outgoingLight*(1.-fresnel)+around(worldRay(reflect(-eye,normal)),.3)*fresnel;
    outgoingLight+=sunColor*lit*glint(normal,eye,sunDir,.04)*fresnel;
  }
`
