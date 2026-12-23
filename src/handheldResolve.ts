// Phones render a single sample. Spend four HDR reads on stair steps in the
// existing display pass, keeping the centre alpha for water and wet streets.
export const handheldResolve=`
  float contrastAt(vec3 a,vec3 b){
    return abs(dot(a-b,vec3(.25,.5,.25)));
  }
  vec3 smoothCorners(vec3 c){
    vec2 d=1./size;
    vec3 l=texture2D(image,st-vec2(d.x,0.)).rgb;
    vec3 r=texture2D(image,st+vec2(d.x,0.)).rgb;
    vec3 u=texture2D(image,st+vec2(0.,d.y)).rgb;
    vec3 b=texture2D(image,st-vec2(0.,d.y)).rgb;
    // Only corners have contrast on both axes. Leave straight lines and
    // texture grain alone, and limit bright HDR bleed into thin dark wires.
    vec2 x=vec2(contrastAt(c,l),contrastAt(c,r));
    vec2 y=vec2(contrastAt(c,u),contrastAt(c,b));
    float edge=min(max(x.x,x.y),max(y.x,y.y));
    float tone=dot(c,vec3(.25,.5,.25));
    float amount=smoothstep(.025,.13,edge/(.12+tone));
    vec3 across=(x.x>x.y?l:r)+(y.x>y.y?u:b);
    return mix(c,min(.5*across,2.*c+.24),.32*amount);
  }
  // One bilinear AO lookup replaces four depth/occlusion pairs. Fade it
  // across depth discontinuities to avoid halos from foreground geometry.
  float contactShade(vec3 p){
    float gap=fwidth(p.z);
    float weight=1.-smoothstep(.05,.3,gap/max(1.,-p.z));
    return mix(1.,texture2D(occlusion,st).r,weight);
  }
`
