// The emission atlas stores a pane mask in alpha, including unlit windows.
// Frames, doors, number plates and condenser fans share the same draw call.
export const windowLight=`
  float pane=texture2D(emissiveMap,vEmissiveMapUv).a;
  vec3 viewDelta=cameraPosition-sitePos;
  if(vMapUv.x>2.){
    vec3 facing=transformDirectionByInverseViewMatrix(normal,viewMatrix);
    float level=clamp(log2(max(1.,length(viewDelta)*.16)),0.,4.);
    vec3 insideShop=throughShop(vMapUv,viewDelta,facing,level);
    totalEmissiveRadiance=insideShop*emissive*vec3(.3,.36,.42);
    outgoingLight=insideShop*(.60-.35*min(1.,emissive.r))+totalEmissiveRadiance;
    pane=1.;
  }
  float rangeFade=1.-smoothstep(38.,64.,length(viewDelta));
  float laneDist=distance(sitePos.xz,vec2(0.,-145.));
  float fixedWeight=ready*(1.-smoothstep(29.,53.,laneDist));
  float coverage=max(fixedWeight,streetReady)*rangeFade*pane;
  if(coverage>.01){
    vec3 N=transformDirectionByInverseViewMatrix(normal,viewMatrix);
    vec3 toEye=normalize(viewDelta);
    vec3 ray=reflect(-toEye,N);
    float edge=1.-clamp(dot(toEye,N),0.,1.);
    vec3 local=vec3(0.);
    if(fixedWeight>0.){
      local=N.x>.72?textureLod(laneSky,ray,1.35).rgb:
        N.z<-.68?textureLod(frontSky,ray,1.35).rgb:textureLod(yardSky,ray,1.35).rgb;
    }
    if(streetReady>0. && fixedWeight<1.){
      vec3 street=textureLod(streetSky,streetRay(sitePos-streetCenter,ray),.78).rgb;
      if(streetMix<1.){
        vec3 previous=textureLod(lastSky,streetRay(sitePos-lastCenter,ray),.78).rgb;
        street=mix(previous,street,streetMix);
      }
      local=mix(street,local,fixedWeight);
    }
    // The probe already contains the weather and sky radiance. Preserve
    // the lamp term and let the reflection displace only the unlit pane.
    float fresnel=vMapUv.x>2.?.39+.54*pow(edge,2.):.27+.55*pow(edge,3.);
    float sky=smoothstep(.09,.49,ray.y);
    vec3 reflected=mix(local,vec3(dot(local,vec3(.2126,.7152,.0722))),.29+.18*sky);
    reflected*=vec3(.88,.96,1.02)*(1.+sky*.39);
    float reflection=coverage*fresnel;
    outgoingLight=mix(outgoingLight,reflected+totalEmissiveRadiance,reflection);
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
