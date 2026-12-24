import * as T from 'three'
import {nightPower} from './lampGlow.ts'

// One material draws every solid part of a boat or a helicopter. Each vertex
// carries roughness, metalness, clear layer and a pattern number. The fraction
// of the pattern is how much sky the part is shut off from: cabins, cockpits.
export const looks={
  paint:[.4,.02,.7,0],matte:[.78,0,0,0],interior:[.8,0,0,.62],
  steel:[.36,.75,.1,0],chrome:[.1,1,0,0],alloy:[.42,.55,.35,0],pipe:[.6,.6,0,0],
  rubber:[.86,0,.06,0],plastic:[.5,0,.35,0],vinyl:[.46,0,.25,.25],cloth:[.93,0,0,.1],
  wood:[.55,0,.3,0],soot:[1,0,0,.8],lens:[.08,.1,1,6],
  // Patterns: lit window, painted hull, rusty hull, planks, sand, lens, dial.
  pane:[.12,.2,1,1],hull:[.36,.02,.8,2],rust:[.55,.1,.25,3],planks:[.72,0,.05,4],
  sand:[1,0,0,5],dial:[.3,0,.5,7],
  // Riveted aluminium skin of an aircraft, under enamel.
  skin:[.34,.06,.85,2]
} as const satisfies Record<string,readonly [number,number,number,number]>
export type Look=keyof typeof looks

const noise=`
  float craftGrit(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
  float craftBlot(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    vec2 k=vec2(0.,1.);
    return mix(mix(mix(craftGrit(i),craftGrit(i+k.yxx),f.x),mix(craftGrit(i+k.xyx),craftGrit(i+k.yyx),f.x),f.y),
      mix(mix(craftGrit(i+k.xxy),craftGrit(i+k.yxy),f.x),mix(craftGrit(i+k.xyy),craftGrit(i+k.yyy),f.x),f.y),f.z);
  }
  // A line of real width that fades instead of shimmering below one pixel.
  float craftLine(float v,float step_,float w){
    float d=abs(fract(v/step_+.5)-.5)*step_,f=max(fwidth(v),1e-5);
    return (1.-smoothstep(w,w+f,d))*min(1.,2.*w/f);
  }
`
// River water leaves a dark wet band, a film of algae above it and streaks
// below the deck. Steel barges rust along the same streaks.
const river=`
  if(kind>1.5&&kind<3.5){
    float drip=craftBlot(vec3(craftPos.x*3.1,craftPos.y*.5,craftPos.z*.7+4.)),fine=craftBlot(craftPos*vec3(13.,2.2,3.));
    float scum=(1.-smoothstep(.04,.2+.16*drip,craftPos.y))*(.55+.3*fine);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.08,.05),scum);
    dull=scum*.6;
    if(kind>2.5){
      float worn=smoothstep(.5,.78,drip*.62+fine*.5);
      diffuseColor.rgb*=.8+.35*fine;
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.17,.062,.026),vec3(.075,.036,.024),fine),worn*.72);
      dull=max(dull,worn);
    }else diffuseColor.rgb*=.94+.09*drip;
    float wet=1.-smoothstep(.02,.07+.08*fine,craftPos.y);
    diffuseColor.rgb*=1.-.45*wet;
    dull*=1.-wet;rough=mix(rough,.14,wet);
  }
  if(kind>3.5&&kind<4.5){
    float grain=craftBlot(craftPos*vec3(2.4,1.,46.)),board=craftGrit(vec3(floor(craftPos.z/.145+.5),1.,floor(craftPos.x/2.7+craftGrit(vec3(floor(craftPos.z/.145+.5)))*3.)));
    diffuseColor.rgb*=(.74+.3*grain+.2*board)*(1.-.7*craftLine(craftPos.z+.0725,.145,.006));
  }
  if(kind>4.5&&kind<5.5){
    float heap=craftBlot(craftPos*vec3(1.1,1.,1.3)),grain=craftGrit(floor(craftPos*34.));
    float close=1.-smoothstep(.2,.8,length(fwidth(craftPos))*34.);
    diffuseColor.rgb*=.72+.42*heap+(grain-.5)*.3*close;
  }
`
// Skin panels follow the frames. Flush rivets run beside every joint, and
// soot settles behind the exhausts.
const air=`
  if(kind>1.5&&kind<2.5){
    float ring=craftLine(craftPos.x-.08,.74,.0035),run=craftLine(craftPos.y-.02,.52,.0035);
    float seam=max(ring,run*step(abs(craftPos.z),9.));
    float dx=abs(abs(fract((craftPos.x-.08)/.74+.5)-.5)*.74-.02),dy=abs(abs(fract((craftPos.y-.02)/.52+.5)-.5)*.52-.02);
    float along=abs(fract(craftPos.y/.05)-.5)*.05,cross_=abs(fract(craftPos.x/.05)-.5)*.05;
    float px=length(fwidth(craftPos))+1e-5,close=1.-smoothstep(.004,.012,px);
    float rivet=close*(1.-smoothstep(.003,.003+px,min(length(vec2(dx,along)),length(vec2(dy,cross_)))));
    diffuseColor.rgb*=1.-.5*seam-.28*rivet;
    float film=craftBlot(craftPos*vec3(2.,3.,3.));
    diffuseColor.rgb*=.95+.07*film;
    // Exhaust gas streams back along the boom from both stubs.
    float trail=clamp((-1.25-craftPos.x)/4.5,0.,1.);
    float soot=step(craftPos.x,-1.2)*(1.-trail)*(1.-smoothstep(.1,.85+trail,abs(craftPos.y-2.35)))*(.35+.4*film);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.047,.043),soot*.7);
    float belly=1.-smoothstep(.6,1.1,craftPos.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.135,.1),belly*(.1+.3*film));
    dull=max(max(soot,belly*.4*film),seam*.5);
  }
`
export type Element='river'|'air'

export function craftFinish(element:Element='river'){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:0,side:T.DoubleSide})
  m.name='Craft'
  // Standard materials skip three's clearcoat lobe unless asked.
  m.defines={...m.defines,USE_CLEARCOAT:''}
  m.dithering=true
  m.customProgramCacheKey=()=>'craft-'+element
  m.onBeforeCompile=s=>{
    s.uniforms.clearcoat={value:1};s.uniforms.clearcoatRoughness={value:.05};s.uniforms.nightPower=nightPower
    const varyings='varying vec4 craftLook;varying vec3 craftPos;\n'
    s.vertexShader='attribute vec4 finish;\n'+varyings+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ncraftLook=finish;craftPos=position;')
    s.fragmentShader=varyings+'uniform float nightPower;\n'+noise+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float kind=floor(craftLook.w+.001),shut=fract(craftLook.w+.001),rough=craftLook.x,dull=0.;
      ${element==='river'?river:air}
    `).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(rough,.85,dull);')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=craftLook.y*(1.-dull);')
    .replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      // Cabin lamps come on with the street lights. No scene light is added.
      if(kind>.5&&kind<1.5)totalEmissiveRadiance+=vec3(1.,.6,.27)*nightPower*(.08+.34*craftBlot(craftPos*vec3(1.7,2.4,1.7)));
      if(kind>5.5&&kind<6.5)totalEmissiveRadiance+=diffuseColor.rgb*nightPower;
      if(kind>6.5)totalEmissiveRadiance+=diffuseColor.rgb*(.12+.5*nightPower);
    `).replace('#include <lights_physical_fragment>',`
      #include <lights_physical_fragment>
      {
        // Rails and trim curve faster than a pixel resolves. Widen the lobe
        // by the screen variance of the normal, and with distance.
        vec3 dn=fwidth(normal);
        float kernel=min(.5*dot(dn,dn),.18),far=smoothstep(25.,220.,length(vViewPosition));
        material.roughness=max(sqrt(material.roughness*material.roughness+kernel),.3*far);
        material.clearcoat=craftLook.z*(1.-dull);
        material.clearcoatRoughness=max(sqrt(material.clearcoatRoughness*material.clearcoatRoughness+kernel*.5),.2*far);
      }
    `).replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      {
        // The sky map has no river or ground below the horizon, so rays that
        // dip there return the dim surface instead of bright sky.
        vec3 ray=transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float open=(1.-shut)*mix(.3,1.,smoothstep(-.3,.08,ray.y));
        reflectedLight.indirectDiffuse*=1.-shut;
        reflectedLight.indirectSpecular*=open;
        clearcoatSpecularIndirect*=open;
      }
    `)
  }
  return m
}

// Thin clear glazing. It thickens towards grazing angles, where the sky is
// reflected. Alpha stays untouched: optics.ts reads it as a surface mask.
export function craftGlass(){
  const m=new T.MeshStandardMaterial({color:0x16262b,roughness:.05,metalness:.1,transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
  m.name='Craft glass'
  m.customProgramCacheKey=()=>'craft-glass'
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float graze=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      diffuseColor.a=mix(.3,.88,graze);
      // The reflection keeps its full strength while the tint stays thin.
      outgoingLight=totalDiffuse+totalSpecular/diffuseColor.a*(.5+.5*graze);
      #include <opaque_fragment>
    `)
  }
  return m
}
