// Compact, high-FPS post-processing shaders for optics.ts:
// 1. Half-res dual-scale GTAO (8 taps, edge-preserving)
// 2. Quarter/eighth-res HDR soft-knee bloom (2 passes total)
// 3. Full-res composite helpers: bilateral AO upsample, Bend-Studio SSCS,
//    puddle SSR, perceptual CAS sharpening, and AgX Punchy filmic contrast look.

export const fullscreenVert=`
  varying vec2 st;
  void main(){
    st=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }
`

const depthPoint=`
  // Half-size passes sample on the border between two depth texels when the
  // full size is even. Snap to the texel that is read, or its depth belongs to
  // a neighbouring row and flat ground gets horizontal shading streaks.
  vec3 point(vec2 uv){
    vec2 full=vec2(textureSize(depthMap,0));
    uv=(floor(clamp(uv,vec2(.001),vec2(.999))*full+.25)+.5)/full;
    float d=texture2D(depthMap,uv).r;
    vec4 v=invProjection*vec4(uv*2.-1.,d*2.-1.,1.);
    return v.xyz/v.w;
  }
  vec3 fastNormal(vec3 p){
    vec3 n=cross(dFdx(p),dFdy(p));
    float l=length(n);
    return l>1e-5?n/l:vec3(0.,0.,1.);
  }
`

// Lean half-resolution dual-scale GTAO (only 8 depth taps per half-res pixel!).
// Packs view-space depth in .r (for fast bilateral upsample without re-reading
// MSAA depth) and dual-scale ambient visibility in .g.
export const gtaoFrag=`
  uniform sampler2D depthMap;
  uniform vec2 size;
  uniform mat4 invProjection;
  uniform bool fast;
  varying vec2 st;
  ${depthPoint}
  void main(){
    float rawD=texture2D(depthMap,st).r;
    if(rawD>=.99985){gl_FragColor=vec4(2000.,1.,0.,1.);return;}
    vec3 p=point(st);
    float dist=-p.z;
    float fall=smoothstep(.45,1.25,dist)*(1.-smoothstep(48.,115.,dist));
    if(fall<=.001){gl_FragColor=vec4(dist,1.,0.,1.);return;}
    vec3 nor=fastNormal(p);
    vec2 texel=1./size;
    float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float baseAngle=ign*6.2831853;
    float pxPerM=size.y*.58/max(dist,.35);
    vec2 rNear=min(36.,pxPerM*.95)*texel;
    vec2 rFar=min(72.,pxPerM*3.8)*texel;
    int dirs=fast?3:4;
    float aoNear=0.,aoFar=0.;
    for(int i=0;i<4;i++){
      if(i>=dirs)break;
      float a=baseAngle+float(i)*(6.2831853/float(dirs));
      vec2 dir=vec2(cos(a),sin(a));
      // Micro crevice sample (0.95 m)
      float f1=.38+.52*fract(ign*3.7+float(i)*.25);
      vec2 uv1=st+dir*rNear*f1;
      if(all(greaterThan(uv1,vec2(.002)))&&all(lessThan(uv1,vec2(.998)))){
        vec3 v=point(uv1)-p;
        float l=length(v);
        aoNear+=max(0.,dot(v,nor)/max(.001,l)-.11)*(1.-smoothstep(.06,1.15,l));
      }
      // Architectural corner sample (3.8 m)
      float f2=.42+.52*fract(ign*5.3+float(i)*.25);
      vec2 uv2=st-dir*rFar*f2;
      if(all(greaterThan(uv2,vec2(.002)))&&all(lessThan(uv2,vec2(.998)))){
        vec3 v=point(uv2)-p;
        float l=length(v);
        aoFar+=max(0.,dot(v,nor)/max(.001,l)-.16)*(1.-smoothstep(.45,4.6,l));
      }
    }
    float inv=1./float(dirs);
    float visNear=1.-min(.58,aoNear*inv*1.65);
    float visFar=1.-min(.42,aoFar*inv*1.25);
    float vis=mix(1.,visNear*mix(1.,visFar,.82),fall);
    gl_FragColor=vec4(dist,vis,0.,1.);
  }
`

// Quarter-resolution soft-knee HDR prefilter + Karis firefly suppression.
export const bloomPrefilterFrag=`
  uniform sampler2D source;
  uniform vec2 texel;
  uniform float threshold;
  varying vec2 st;
  vec3 softKnee(vec3 c){
    c=min(c,vec3(6.));
    float br=max(c.r,max(c.g,c.b));
    float knee=threshold*.5+.001;
    float soft=clamp(br-threshold+knee,0.,2.*knee);
    soft=soft*soft/(4.*knee);
    return c*(max(soft,br-threshold)/max(br,.0001));
  }
  void main(){
    vec3 a=softKnee(texture2D(source,st+texel*vec2(-1.,-1.)).rgb);
    vec3 b=softKnee(texture2D(source,st+texel*vec2( 1.,-1.)).rgb);
    vec3 c=softKnee(texture2D(source,st+texel*vec2(-1., 1.)).rgb);
    vec3 d=softKnee(texture2D(source,st+texel*vec2( 1., 1.)).rgb);
    float wa=1./(1.+max(a.r,max(a.g,a.b)));
    float wb=1./(1.+max(b.r,max(b.g,b.b)));
    float wc=1./(1.+max(c.r,max(c.g,c.b)));
    float wd=1./(1.+max(d.r,max(d.g,d.b)));
    gl_FragColor=vec4((a*wa+b*wb+c*wc+d*wd)/(wa+wb+wc+wd),1.);
  }
`

// Wide Dual-Kawase blur kernel (runs once at 1/8 res for silky optical halation).
export const kawaseBlurFrag=`
  uniform sampler2D source;
  uniform vec2 texel;
  varying vec2 st;
  void main(){
    vec2 h=texel*1.5;
    vec3 sum=texture2D(source,st).rgb*4.;
    sum+=texture2D(source,st+vec2(-h.x,-h.y)).rgb*2.;
    sum+=texture2D(source,st+vec2( h.x,-h.y)).rgb*2.;
    sum+=texture2D(source,st+vec2(-h.x, h.y)).rgb*2.;
    sum+=texture2D(source,st+vec2( h.x, h.y)).rgb*2.;
    sum+=texture2D(source,st+vec2(-h.x*2.,0.)).rgb;
    sum+=texture2D(source,st+vec2( h.x*2.,0.)).rgb;
    sum+=texture2D(source,st+vec2(0.,-h.y*2.)).rgb;
    sum+=texture2D(source,st+vec2(0., h.y*2.)).rgb;
    gl_FragColor=vec4(sum/16.,1.);
  }
`

// Composite pass helpers:
// 1. 5-tap depth-guided bilateral upsample of half-res GTAO (zero extra blur pass!)
// 2. Crisp 8-step Screen-Space Contact Shadows (Bend Studio method)
// 3. Rain Puddle SSR
// 4. Perceptual Contrast-Adaptive Sharpening (CAS)
export const compositeHelpers=`
  ${depthPoint}
  float bilateralAO(vec2 uv,float z0,vec2 halfTexel){
    vec2 o=halfTexel*1.15;
    vec2 s0=texture2D(aoMap,uv).rg;
    vec2 s1=texture2D(aoMap,uv+vec2( o.x, 0.)).rg;
    vec2 s2=texture2D(aoMap,uv+vec2(-o.x, 0.)).rg;
    vec2 s3=texture2D(aoMap,uv+vec2( 0., o.y)).rg;
    vec2 s4=texture2D(aoMap,uv+vec2( 0.,-o.y)).rg;
    float scale=1./max(.22,z0*.05);
    float w0=.32*exp(-abs(s0.r-z0)*scale);
    float w1=.17*exp(-abs(s1.r-z0)*scale);
    float w2=.17*exp(-abs(s2.r-z0)*scale);
    float w3=.17*exp(-abs(s3.r-z0)*scale);
    float w4=.17*exp(-abs(s4.r-z0)*scale);
    float ws=w0+w1+w2+w3+w4;
    return ws>.001?(s0.g*w0+s1.g*w1+s2.g*w2+s3.g*w3+s4.g*w4)/ws:s0.g;
  }

  float contactShadow(vec3 p,vec3 nor,vec3 sunView,float strength){
    float dist=-p.z;
    if(strength<=.02||dist<.25||dist>65.)return 1.;
    float ndl=dot(nor,sunView);
    if(ndl<=.02)return 1.;
    float fade=(1.-smoothstep(40.,65.,dist))*smoothstep(.02,.16,ndl);
    float rayLen=clamp(dist*.024,.28,1.38);
    vec3 endP=p+sunView*rayLen;
    if(endP.z>-.08)return 1.;
    vec4 clipEnd=waterProjection*vec4(endP,1.);
    vec2 endUV=clipEnd.xy/clipEnd.w*.5+.5;
    vec2 deltaUV=endUV-st;
    if(length(deltaUV*size)<1.4)return 1.;
    float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float thickness=clamp(.032+dist*.007,.032,.25);
    float occ=0.;
    const int STEPS=8;
    for(int i=1;i<=STEPS;i++){
      float t=(float(i)-.45+ign*.55)/float(STEPS);
      vec2 suv=st+deltaUV*t;
      if(any(lessThan(suv,vec2(.002)))||any(greaterThan(suv,vec2(.998))))break;
      float rayZ=1./mix(-1./p.z,-1./endP.z,t);
      float sampleZ=-point(suv).z;
      float diff=rayZ-sampleZ;
      if(diff>.012&&diff<thickness){
        float edgeFade=1.-smoothstep(.72,1.,t);
        float thickFade=1.-smoothstep(thickness*.58,thickness,diff);
        occ=max(occ,edgeFade*thickFade);
      }
    }
    return 1.-occ*.74*strength*fade;
  }

  vec3 puddleSSR(vec3 p,vec3 nor,out float hit){
    hit=0.;
    vec3 eye=normalize(p);
    vec3 ray=reflect(eye,nor);
    if(ray.z>.05)return vec3(0.);
    vec3 endP=p+ray*26.;
    if(endP.z>-.1)endP=p+ray*((-.1-p.z)/min(ray.z,-.001));
    vec4 clipEnd=waterProjection*vec4(endP,1.);
    if(clipEnd.w<.01)return vec3(0.);
    vec2 deltaUV=clipEnd.xy/clipEnd.w*.5+.5-st;
    float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    for(int i=1;i<=12;i++){
      float t=(float(i)-.45+.5*ign)/12.;
      vec2 suv=st+deltaUV*t;
      if(any(lessThan(suv,vec2(.005)))||any(greaterThan(suv,vec2(.995))))break;
      float rayZ=1./mix(-1./p.z,-1./endP.z,t);
      float sampleZ=-point(suv).z;
      float diff=rayZ-sampleZ;
      if(diff>.02&&diff<max(.75,rayZ*.09)&&sampleZ>-p.z+.08){
        vec2 border=min(suv,1.-suv);
        hit=smoothstep(0.,.06,min(border.x,border.y))*(1.-smoothstep(.75,1.,t));
        return min(texture2D(image,suv).rgb,vec3(2.4));
      }
    }
    return vec3(0.);
  }

  vec3 perceptualCAS(vec3 c,vec2 texel,float amount){
    vec3 n=texture2D(image,st+vec2(0.,texel.y)).rgb;
    vec3 s=texture2D(image,st-vec2(0.,texel.y)).rgb;
    vec3 e=texture2D(image,st+vec2(texel.x,0.)).rgb;
    vec3 w=texture2D(image,st-vec2(texel.x,0.)).rgb;
    vec3 lc=c/(1.+c),ln=n/(1.+n),ls=s/(1.+s),le=e/(1.+e),lw=w/(1.+w);
    vec3 mn=min(lc,min(min(ln,ls),min(le,lw)));
    vec3 mx=max(lc,max(max(ln,ls),max(le,lw)));
    vec3 amp=sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(.001)),0.,1.));
    vec3 weight=amp*(-.135*amount);
    vec3 outP=(lc+(ln+ls+le+lw)*weight)/(1.+4.*weight);
    outP=clamp(outP,mn*.95,mx*1.05);
    return outP/max(vec3(.005),1.-outP);
  }
`
