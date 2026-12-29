import {dressedSurface} from './windowDressing.ts'

// Map an eye ray through the wall opening before sampling the shared
// glass atlas. Keep depth in metres and filter the reveal at pixel scale.
export const recessedGlass=`
  vec2 glassUv=vMapUv;
  float paneCoverage=1.;
  float recessShade=1.;
  vec3 lining=vec3(0.);
  vec2 pixel=fwidth(vMapUv)*4.;
  float sunReveal=1.;
  float revealDepth=mix(.155,.235,fract(roomCode.z*.713));
  // Custom frames already have shallow stone surrounds. Trace only the
  // glass setback there, leaving the measured wall and jambs in place.
  float setback=roomCode.w>.5?revealDepth:.085;
  if(roomCode.x>0.){
    vec3 view=cameraPosition-sitePos;
    float reach=1.-smoothstep(68.,148.,length(view));
    vec3 face=transformDirectionByInverseViewMatrix(normalize(vNormal),viewMatrix);
    vec3 right=vec3(face.z,0.,-face.x);
    vec2 slope=-vec2(dot(view,right),view.y)/max(.05,dot(view,face));
    vec2 dim=.025*roomCode.xy;
    float depth=setback*reach;
    vec2 start=(fract(vMapUv*4.)-.01)/.98;
    vec2 shift=slope*depth/dim;
    vec2 end=start+shift;
    vec2 space=min(end,1.-end);
    vec2 feather=max(pixel*.57,vec2(.0005));
    vec2 inside=smoothstep(-feather,feather,space);
    paneCoverage=mix(1.,inside.x*inside.y,reach);
    vec2 t=(.5-sign(shift)*(start-.5))/max(abs(shift),vec2(.0001));
    float lintel=step(t.y,t.x)*step(0.,shift.y);
    float sill=step(t.y,t.x)*step(shift.y,0.);
    float edge=clamp(min(t.x,t.y),0.,1.);
    float ao=1.-.57*edge;
    lining=vec3(.39,.348,.292)*ao*(.78-.48*lintel+.46*sill);
    vec2 m=space*dim;
    float rim=min(m.x,m.y);
    recessShade=mix(1.,.36+.64*smoothstep(.0,.175,rim),reach);
    // Keep texture gradients independent of the tile clamp. Otherwise
    // a seam at the edge of a jamb leaks bright neighbouring windows.
    glassUv=(floor(vMapUv*4.)+.01+.98*clamp(end,0.,1.))*.25;
  }
  #if NUM_DIR_LIGHTS > 0
  // The lintel and the jamb on the sun's side shade the pane. The shadow map
  // is too coarse for a reveal of a hand's width, so trace it to the opening.
  if(roomCode.x>0.){
    vec3 face=transformDirectionByInverseViewMatrix(normalize(vNormal),viewMatrix);
    vec3 key=transformDirectionByInverseViewMatrix(directionalLights[0].direction,viewMatrix);
    float facing=dot(key,face),near=1.-smoothstep(100.,185.,length(cameraPosition-sitePos));
    if(facing>.02&&near>0.){
      vec2 dim=.025*roomCode.xy;
      vec2 at=(fract(glassUv*4.)-.01)/.98*dim+vec2(dot(key,vec3(face.z,0.,-face.x)),key.y)/facing*setback;
      vec2 soft=vec2(.012)+pixel*dim;
      vec2 lit=smoothstep(-soft,soft,min(at,dim-at));
      sunReveal=mix(1.,lit.x*lit.y,near*paneCoverage);
    }
  }
  #endif
  vec4 surface=textureGrad(map,glassUv,dFdx(vMapUv),dFdy(vMapUv));
  vec4 lightsAtGlass=textureGrad(emissiveMap,glassUv,dFdx(vMapUv),dFdy(vMapUv));
  ${dressedSurface}
  diffuseColor.rgb*=mix(lining,surface.rgb*recessShade,paneCoverage);
  diffuseColor.a*=surface.a;
`

export const recessedLights=`
  totalEmissiveRadiance*=lightsAtGlass.rgb*paneCoverage*recessShade;
`

export const recessedSun=`
  reflectedLight.directDiffuse*=sunReveal;
  reflectedLight.directSpecular*=sunReveal;
  #include <lights_fragment_end>
`
