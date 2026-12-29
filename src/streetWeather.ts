// A single expanding ring per world-space cell. Fade before the edge so
// neighbouring cells can advance on different clocks without a seam.
export const puddleMotion=`
  vec2 rainRing(vec2 pos,float clock){
    vec2 tile=pos*1.65;
    vec3 hash=fract(floor(tile).xyx*vec3(.1031,.103,.0973));
    hash+=dot(hash,hash.yzx+33.33);
    hash=fract((hash.xxy+hash.yzz)*hash.zyx);
    float age=fract(clock*1.36+hash.z);
    vec2 d=fract(tile)-.5+(hash.xy-.5)*.29;
    float r=length(d),wave=(r-age*.31)*26.;
    return d/max(.01,r)*wave*max(0.,1.-wave*wave)*(1.-age)*smoothstep(0.,.12,age);
  }
  vec2 wheelWake(vec3 site){
    vec2 slope=vec2(0.);
    for(int i=0;i<4;i++){
      if(i>=glassCount)break;
      vec3 delta=site-glassCars[i].xyz;
      float speed=glassAxes[i].w;
      if(dot(delta,delta)>49.||abs(delta.y)>.6||abs(speed)<2.)continue;
      vec2 axis=glassAxes[i].xy*sign(speed),side=vec2(-axis.y,axis.x);
      float wake=-dot(delta.xz,axis)-1.12;
      float trail=min(5.,abs(speed)*.38);
      if(wake<0.||wake>trail)continue;
      float across=dot(delta.xz,side);
      float crest=abs(across)-.71-.27*wake;
      float fade=(1.-wake/trail)*smoothstep(0.,.35,wake)*smoothstep(2.,9.,abs(speed));
      slope+=(side*sign(across)+axis*.27)*fade*crest*max(0.,1.-12.*crest*crest);
    }
    return slope;
  }`

// Integrate the visible length of a tapered beam. Clip to the opaque
// surface and both ends of the cone before solving the side intersection.
// The vertical spread is narrower than the horizontal fan of a dipped beam.
export const fogLight=`
  uniform vec4 beamSources[2],spillAxes[2];
  uniform vec3 driverAt,driverAim;
  uniform float driverLight,scatterFog;
  float lightPath(vec3 eye,vec3 ray,float stop,vec3 axis){
    float z=dot(eye,axis),dz=dot(ray,axis);
    float inv=1./(abs(dz)<.00001?.00001:dz);
    vec2 ends=vec2(-z,22.-z)*inv;
    float lo=max(0.,min(ends.x,ends.y)),hi=min(stop,max(ends.x,ends.y));
    if(hi<=lo)return 0.;
    vec3 p=eye+ray*lo;
    float front=z+lo*dz;
    vec3 r=(p-axis*front)*vec3(1.,2.25,1.);
    vec3 d=(ray-axis*dz)*vec3(1.,2.25,1.);
    float width=.38+.18*front,spread=.18*dz;
    float a=dot(d,d)-spread*spread,b=dot(r,d)-width*spread,c=dot(r,r)-width*width;
    float h=b*b-a*c;
    if(h<=0.&&a>=0.)return 0.;
    float first=0.,last=hi-lo;
    if(abs(a)<.00001){
      if(b>.00001)last=min(last,-c/(2.*b));
      else if(b<-.00001)first=max(first,-c/(2.*b));
      else if(c>0.)return 0.;
    }else if(h>0.){
      vec2 roots=(-b+vec2(-1.,1.)*sqrt(h))/a;
      if(a>0.){first=max(first,roots.x);last=min(last,roots.y);}
      else if(dz>0.)first=max(first,roots.x);
      else last=min(last,roots.y);
    }
    if(last<=first)return 0.;
    float mid=.5*(first+last);
    float reach=front+mid*dz;
    vec3 centre=(r+mid*d)/(width+mid*spread);
    return (last-first)*max(0.,1.-dot(centre,centre))*(1.-smoothstep(5.,22.,reach))/(1.+reach*.24);
  }
  float inFog(vec3 surface){
    float stop=min(length(surface),45.);
    vec3 ray=normalize(surface);
    float light=0.;
    if(driverLight>0.){
      vec3 side=vec3(-driverAim.z,0.,driverAim.x)*.61;
      vec3 eye=eyeWorld[3].xyz-driverAt;
      light+=driverLight*(lightPath(eye-side,ray,stop,driverAim)+lightPath(eye+side,ray,stop,driverAim));
    }
    if(beamSources[0].w>0.){
      vec3 axis=normalize(vec3(spillAxes[0].x,-.025,spillAxes[0].y));
      light+=beamSources[0].w*lightPath(eyeWorld[3].xyz-beamSources[0].xyz,ray,stop,axis);
    }
    return min(.35,light*scatterFog);
  }`
