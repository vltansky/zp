import * as T from 'three'
import {bodyDust} from './roadDust.ts'
import {device} from './deviceProfile.ts'
import {markLift,tracks,type WheelSupport,type Surface} from './vehiclePose.ts'
import {drawPlate,type PlateKind} from './regPlates.ts'
import type {windowProbes} from './reflections.ts'
import {boxProjection} from './boxProjection.ts'
import {coatLamps,streakHead,streakUniforms} from './lampStreaks.ts'
import {nightPower} from './lampGlow.ts'
import {fittingShader} from './fittingFinish.ts'
import {bounceShader} from './bounceLight.ts'
import {syncMaterialVariants} from './materialVariant.ts'

type Probe=ReturnType<typeof windowProbes>['road']
type Coat='paint'|'glass'|'aged'|'glazing'|'fitting'
const finishes=new Map<T.MeshStandardMaterial,Coat>()
// Livery drawn into a fitting material before the shared shading is added.
export type Livery={key:string;paint:(s:T.WebGLProgramParametersWithUniforms)=>void}
const liveries=new WeakMap<T.Material,Livery>()
// Materials already carrying the finish or the shared car shading.
const shaded=new WeakSet<T.Material>()
const panes=new WeakSet<T.Material>()
// Glass and lamp lenses let light through to what lies behind them.
export const clear=(m:T.Material)=>panes.has(m)||m.transparent||/glass|lamp|light|lens/i.test(m.name)
let street:Probe|undefined
// Interior parallax and metallic flake, off on the low preset. A uniform,
// so a quality change costs no recompile.
const detail={value:1}
export function carQuality(quality:number){detail.value=quality>0?1:0}
// Metallic shades of the traffic palette (movingCars.ts), in linear RGB as
// the instance colour reaches the shader.
const metals={value:[0xa9adb0,0x4a4d52,0x5d84a3,0x1f2f4a].map(n=>new T.Vector3(...new T.Color(n).toArray()))}

// `enamel` is the linear colour of the paint drawn into a body's atlas. Traffic
// replaces that colour, and only that, with the paint of each car.
export function coat(m:T.MeshStandardMaterial,kind:Coat,enamel?:readonly [number,number,number]){
  finishes.set(m,kind)
  if(enamel)m.userData.enamel=[...enamel]
  if(kind==='glass'||kind==='glazing'){panes.add(m);m.userData.carPane=true}
  // Standard materials skip three's clearcoat lobe unless asked. It adds a
  // sharp, shadowed sun glint over the broad base highlight.
  m.defines={...m.defines,USE_CLEARCOAT:''}
  // Sky gradients reflected in dark paint and glass band without it.
  m.dithering=true
  // Every vertex of a fitting brings its own finish.
  if(kind==='fitting'){if(street)reflectCars(street);return}
  if(kind==='glass'){
    m.transparent=false;m.opacity=1;m.depthWrite=true
    m.color.setHex(0x1b2224);m.map=null
    m.normalMap=null;m.roughnessMap=null;m.metalnessMap=null
    m.metalness=0;m.roughness=.11
  }else if(kind==='aged'){
    m.roughness=.42;m.metalness=.18
    if(m.map)m.map.anisotropy=Math.min(8,device.anisotropy)
  }else if(kind==='glazing'){
    m.roughness=.16;m.metalness=.26
  }else{
    m.metalness=.18;m.roughness=.27
  }
  // Materials cloned after the probe exists, such as traffic paint built
  // later than the garage, still receive the finish before their first draw.
  if(street)reflectCars(street)
}

// Bus and tram enamel. The whole mesh shares one finish, read as the default
// of the attribute that fittings carry per vertex.
export function enamel(m:T.MeshStandardMaterial,finish:readonly [number,number,number],livery?:Livery){
  const o=m as T.Material&{defaultAttributeValues?:Record<string,number[]>}
  o.defaultAttributeValues={...o.defaultAttributeValues,finish:[...finish,0]}
  if(livery)liveries.set(m,livery)
  coat(m,'fitting')
}

// The sky probe has no horizon and knows nothing of the car itself, so a
// lower door would mirror open sky. Fade reflections that dip below the
// surface's own geometric tangent plane or point at the road.
const envChunk=(()=>{
  const chunk=T.ShaderChunk.envmap_physical_pars_fragment,at=chunk.indexOf('vec3 getIBLRadiance(')
  const ret='return envMapColor.rgb * envMapIntensity;',end=chunk.indexOf(ret,at)
  return end<0?chunk:chunk.slice(0,end)+'return envMapColor.rgb * envMapIntensity * carHorizon( reflectVec ) * carSkyline( reflectVec );'+chunk.slice(end+ret.length)
})()

// Occlusion baked by carOcclusion.ts, horizon fade, specular antialiasing and
// per-instance wear, shared by every car material. Meshes without the baked
// attributes read zero: unoccluded and fresh.
function carShading(s:T.WebGLProgramParametersWithUniforms){
  if(s.vertexShader.includes('carOcclusion'))return
  s.uniforms.carDetail=detail
  // Wear is per instance, plus 2 when somebody drives the car. The player's plain meshes share the pool
  // geometry, so reading it there would borrow another car's value.
  s.vertexShader='attribute vec2 carOcclusion;\n#ifdef USE_INSTANCING\nattribute float carWear;\n#endif\nvarying vec2 carOcc;\nvarying float carAge;\nvarying float carDriver;\n'+
    s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncarOcc=carOcclusion;\ncarDriver=0.;\n#ifdef USE_INSTANCING\ncarDriver=step(1.5,carWear);carAge=carWear-2.*carDriver;\n#else\n#ifdef CAR_AGE\ncarAge=CAR_AGE;\n#else\ncarAge=.35;\n#endif\n#endif')
  s.fragmentShader='varying vec2 carOcc;\nvarying float carAge;\nvarying float carDriver;\nuniform float carDetail;\n'+s.fragmentShader
    .replace('#include <envmap_physical_pars_fragment>','')
    .replace('#include <normal_pars_fragment>',`
      #include <normal_pars_fragment>
      float carHorizon(vec3 ray){
        float h=1.;
        #ifndef FLAT_SHADED
          vec3 g=transformDirectionByInverseViewMatrix(normalize(vNormal),viewMatrix)*(gl_FrontFacing?1.:-1.);
          h=clamp(1.+dot(ray,g),0.,1.);h*=h;
        #endif
        // The street under the horizon is far darker than what stands on it.
        // The line between them is what makes lacquer read as lacquer.
        return h*mix(.24,1.,smoothstep(-.09,.03,ray.y));
      }
      // The sky probe has no houses or trees. They fill the lowest 15°.
      float carSkyline(vec3 ray){return mix(.42,1.,smoothstep(.06,.3,ray.y));}
    `+envChunk)
    .replace('#include <lights_physical_fragment>',`
      #include <lights_physical_fragment>
      {
        // Thin chrome and trim curve faster than a pixel can resolve. Widen
        // the lobe by the shading normal's screen variance (Kaplanyan 2016)
        // and floor it with distance so far cars never sparkle.
        vec3 dn=fwidth(normal);
        float kernel=min(.5*dot(dn,dn),.18),far=smoothstep(14.,90.,length(vViewPosition));
        material.roughness=max(sqrt(material.roughness*material.roughness+kernel),.24*far);
        #ifdef USE_CLEARCOAT
          material.clearcoatRoughness=max(sqrt(material.clearcoatRoughness*material.clearcoatRoughness+kernel*.5),.12*far);
        #endif
      }
    `)
    .replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      {
        float open=1.-carOcc.x,crease=carOcc.y;
        reflectedLight.indirectDiffuse*=open*(1.-.35*crease);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect*=open;
          clearcoatSpecularDirect*=1.-.6*crease;
        #endif
        reflectedLight.indirectSpecular*=computeSpecularOcclusion(saturate(dot(geometryNormal,geometryViewDir)),open,material.roughness);
        // Sun reaches into seams only at grazing angles the shadow map misses.
        reflectedLight.directDiffuse*=1.-.4*crease;
        reflectedLight.directSpecular*=1.-.6*crease;
      }
    `)
  // Goes in ahead of the baked shade, so an arch or a sill stays dark.
  bounceShader(s,'body')
}

// A disabled attribute reads whatever the last program left at its
// location. Pin the baked inputs to zero for meshes that lack them.
function unbaked(m:T.Material){
  const o=m as T.Material&{defaultAttributeValues?:Record<string,number[]>}
  o.defaultAttributeValues={carOcclusion:[0,0],carWear:[0],finish:[.6,0,0,0],...o.defaultAttributeValues}
}

// Car parts without a finish of their own: trim, tyres, lamps and plates.
export function shadeCar(m:T.Material){
  if(shaded.has(m)||!(m instanceof T.MeshStandardMaterial))return
  shaded.add(m)
  unbaked(m)
  if(finishes.has(m))return
  const old=m.onBeforeCompile,key=m.customProgramCacheKey(),own=m.customProgramCacheKey!==T.Material.prototype.customProgramCacheKey
  const custom=m.customProgramCacheKey.bind(m)
  m.onBeforeCompile=(s,r)=>{old.call(m,s,r);carShading(s)}
  m.customProgramCacheKey=()=>(own?custom():key)+'|car'
  syncMaterialVariants(m)
}

// Parallax interior behind opaque glass, in the bodyPos frame: forward is -Z,
// the driver sits on the left. A ray from the pane crosses a cabin box between
// the pillars unless a seat, a headrest, the steering wheel or the driver of a
// moving car is nearer. They are solid, so a side window shows them as well as
// the windscreen does. Above the belt the far wall is glass between pillars:
// w reports how much street shows through it, so all of it stands out dark
// against daylight.
const cabin=`
  float slab(vec3 p,vec3 inv,vec3 c,vec3 h){
    vec3 a=(c-p)*inv,b=abs(inv)*h,n=a-b,f=a+b;
    float near=max(max(n.x,n.y),n.z),far=min(min(f.x,f.y),f.z);
    return near>far||far<0.?1e4:max(near,0.);
  }
  float egg(vec3 p,vec3 d,vec3 c,vec3 r){
    vec3 q=(p-c)/r,e=d/r;
    float a=dot(e,e),b=dot(q,e),k=b*b-a*(dot(q,q)-1.);
    return k<0.||b>0.?1e4:max(0.,(-b-sqrt(k))/a);
  }
  vec4 cabinView(vec3 p,vec3 d,vec3 light){
    float front=mix(arches.x,arches.y,.12),back=mix(arches.x,arches.y,1.05),belt=pane.x;
    vec3 lo=vec3(-.7,belt-.45,min(front,back)),hi=vec3(.7,pane.y-.03,max(front,back));
    d=normalize(d+vec3(1e-4,1e-4,1e-4));
    p=clamp(p,lo+.002,hi-.002);
    vec3 inv=1./d,wall=(mix(lo,hi,step(0.,d))-p)*inv;
    float t=min(min(wall.x,wall.y),wall.z);
    vec3 tone=vec3(.034,.032,.03)*(wall.y<=t+1e-4&&d.y>0.?2.6:1.);
    vec3 exit=p+d*t;
    float through=wall.y>t+1e-4?smoothstep(belt+.02,belt+.06,exit.y)*(1.-smoothstep(hi.y-.08,hi.y-.04,exit.y)):0.;
    // Door posts stand between the panes of the far side.
    if(wall.x<=t+1e-4){
      float along=(exit.z-lo.z)/(hi.z-lo.z);
      through*=smoothstep(.025,.04,abs(along-.5))*smoothstep(.05,.09,along)*(1.-smoothstep(.93,.97,along));
    }
    float seat=mix(arches.x,arches.y,.56),hit=slab(p,inv,vec3(0.,belt-.14,mix(arches.x,arches.y,.9)),vec3(.6,.27,.07));
    for(int i=0;i<2;i++){
      float x=i==0?-.37:.37;
      hit=min(hit,min(slab(p,inv,vec3(x,belt-.13,seat),vec3(.23,.28,.055)),slab(p,inv,vec3(x,belt+.23,seat+.01),vec3(.12,.07,.04))));
    }
    if(hit<t){t=hit;through=0.;tone=vec3(.075,.07,.064)*mix(.5,1.,smoothstep(belt-.2,belt+.2,p.y+d.y*t));}
    if(carDriver>.5){
      vec3 c=vec3(-.37,belt-.06,seat-.17),face=vec3(-.37,min(belt+.31,hi.y-.14),seat-.17);
      hit=egg(p,d,c,vec3(.235,.29,.13));
      if(hit<t){t=hit;through=0.;tone=vec3(.07,.076,.088)*(.35+.65*smoothstep(-.25,.25,p.y+d.y*t-c.y));}
      hit=egg(p,d,face,vec3(.08,.12,.1));
      if(hit<t){
        t=hit;through=0.;
        vec3 h=p+d*t-face;
        tone=mix(vec3(.2,.125,.09),vec3(.03,.024,.02),smoothstep(-.01,.03,h.y*.8+h.z-.02));
      }
    }
    float z=front+.34,ts=(z-p.z)*inv.z;
    if(ts>0.&&ts<t){
      vec3 h=p+d*ts;
      if(abs(length(h.xy-vec2(-.37,belt+.03))-.17)<.022){t=ts;through=0.;tone=vec3(.012);}
    }
    return vec4(tone*light*(1.-.45*smoothstep(.2,1.5,t)),through);
  }
`

const noise=`
  float grit(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
  float blot(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    vec2 k=vec2(0.,1.);
    return mix(mix(mix(grit(i),grit(i+k.yxx),f.x),mix(grit(i+k.xyx),grit(i+k.yyx),f.x),f.y),
      mix(mix(grit(i+k.xxy),grit(i+k.yxy),f.x),mix(grit(i+k.xyy),grit(i+k.yyy),f.x),f.y),f.z);
  }
`

// Road film collects on the sills and in a fan behind each tyre, dust on
// the flat panels. Rust starts at the same places on the worn bodies.
function grime(kind:Coat){
  if(kind==='glass'||kind==='glazing')return ''
  return `
    if(windowMask<.5){
      float behind=sign(arches.y-arches.x),spray=0.,lip=0.;
      for(int i=0;i<2;i++){
        vec2 d=vec2(bodyPos.z-(i==0?arches.x:arches.y),bodyPos.y-arches.z);
        float gap=length(d)-arches.w,trail=clamp(.5+.6*behind*d.x/arches.w,0.,1.);
        spray=max(spray,(1.-smoothstep(-.02,.1+.22*trail,gap))*mix(.3,1.,trail));
        lip=max(lip,1.-smoothstep(.0,.07,abs(gap-.03)));
      }
      spray*=1.-smoothstep(arches.z+.2,arches.z+arches.w+.25,bodyPos.y);
      float sill=1.-smoothstep(.2,.56,bodyPos.y);
      float cloud=blot(bodyPos*vec3(7.,11.,7.)),fleck=step(.83,grit(floor(bodyPos*vec3(160.,190.,160.))));
      // Flecks smaller than a pixel would only shimmer in distant traffic.
      float fine=1.-smoothstep(.15,.5,length(fwidth(bodyPos))*160.);
      fleck*=fine;
      grime=clamp(max(sill*.62,spray)*(.6+.65*cloud)+spray*fleck*.35,0.,1.)*${kind==='aged'?'.26':'.42'};
      float top=smoothstep(.72,.93,abs(carNormal.y))*smoothstep(.62,.85,bodyPos.y);
      float dust=top*(.04+.07*blot(bodyPos*3.1))*bodyDust;
      grime*=mix(1.,bodyDust,.65);
      #ifdef USE_MAP
        grime*=.55;dust*=.6;
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.155,.105),grime);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.37,.3),dust);
      grime=max(grime,dust*.8);
      ${kind==='aged'?`
        float rust=smoothstep(.69,.77,blot(bodyPos*vec3(17.,23.,17.)))*max(lip,sill*.8)
          +step(.93,grit(floor(bodyPos*90.)))*lip*.6*fine;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.058,.022)*(.65+.7*cloud),clamp(rust,0.,1.)*.85);
        grime=max(grime,rust);
      `:''}
    }
  `
}

// Attach after the street cube exists, before the first draw. All clones
// share the finish and borrow the existing two captures, including at dusk.
export function reflectCars(probe:Probe){
  street=probe
  for(const [m,kind] of finishes){
    const classic=m.name==='Windows'||m.name==='CarBody'
    const livery=liveries.get(m)
    m.customProgramCacheKey=()=>kind+(livery?'-'+livery.key:classic?'-zup':m.name==='material_12'?'-samara':m.name==='.019'?'-saloon':'')
    const aged=kind==='aged',pane=kind==='glass'||kind==='glazing'
    shaded.add(m)
    unbaked(m)
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,probe,streakUniforms,{nightPower})
      if(kind==='fitting'){livery?.paint(s);fittingShader(s,noise);carShading(s);return}
      s.uniforms.carMetals=metals
      s.uniforms.bodyDust=s.instancing?{value:1}:bodyDust
      // Arches and panes in the bodyPos frame, measured by fitFinish().
      s.uniforms.arches={value:new T.Vector4(...(m.userData.arches??[-1.3,1.15,.29,.29]))}
      s.uniforms.pane={value:new T.Vector2(...(m.userData.pane??[.86,1.35]))}
      s.uniforms.enamel={value:new T.Vector3(...(m.userData.enamel??[0,0,0]))}
      // The player's own choice, see carPaint.ts. Traffic brings instance colours.
      const own=new T.Color(m.userData.repaint??0)
      s.uniforms.repaint={value:new T.Vector4(own.r,own.g,own.b,m.userData.repaint===undefined?0:1)}
      s.uniforms.clearcoat={value:pane?1:aged?.6:.95}
      s.uniforms.clearcoatRoughness={value:pane?.03:aged?.11:.045}
      // The 2107 alone retained its Z-up export. Express every pane in
      // car coordinates, including instanced copies in parked rows.
      const varyings='varying vec3 bodyPos; varying mat3 carAxes;\n'
      s.vertexShader=varyings+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        carAxes=mat3(modelViewMatrix);
        #ifdef USE_INSTANCING
          carAxes=carAxes*mat3(instanceMatrix);
        #endif
        bodyPos=position;
        ${classic?`
          bodyPos=vec3(position.x,position.z,position.y-.24);
          carAxes=mat3(carAxes[0],carAxes[2],carAxes[1]);`:''}
      `)
      // A coarse sun map samples the bonnet itself across several texels,
      // leaving parallel dark bands. Offset the receiver only, never the
      // silhouette cast onto the road. The close cascade comes first.
      if(kind==='paint')s.vertexShader=s.vertexShader.replace('#include <shadowmap_vertex>',`
        #include <shadowmap_vertex>
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          float extraBias=max(0.,.22*1024./directionalLightShadows[0].shadowMapSize.x-directionalLightShadows[0].shadowNormalBias);
          vDirectionalShadowCoord[0]+=directionalShadowMatrix[0]*vec4(shadowWorldNormal*extraBias,0.);
        #endif
      `)
      s.fragmentShader=varyings+`
        ${streakHead}uniform float nightPower;
        uniform samplerCube streetSky,lastSky;
        uniform float streetReady,streetMix;
        uniform vec3 streetCenter,lastCenter;
        uniform mat3 streetBox,lastBox;
        ${boxProjection}
        uniform vec4 arches;
        uniform vec2 pane;
        uniform vec3 enamel;
        uniform vec4 repaint;
        uniform float bodyDust;
        uniform vec3 carMetals[4];
      `+noise+cabin+s.fragmentShader.replace('#include <color_fragment>',`
        float enamelled=0.;
        ${pane?'#include <color_fragment>':`
          vec3 atlas=diffuseColor.rgb;
          #include <color_fragment>
          #ifdef USE_MAP
            vec4 chosen=repaint;
            #ifdef USE_COLOR
              chosen=vec4(vColor.rgb,1.);
            #endif
            // A body finish needs the enamel mask even on a factory-colour atlas.
            bool paintMask=chosen.a>.5;
            #ifdef BODY_FINISH
              paintMask=true;
            #endif
            if(enamel.x>0.&&paintMask){
              const vec3 luma=vec3(.2126,.7152,.0722);
              float own=1.-smoothstep(.16,.36,distance(atlas/max(length(atlas),1e-4),normalize(enamel)));
              // The scans fade a blue door into brown rust through purple.
              // Take what is left of the blue for paint and the rest for rust.
              float bright=dot(atlas,luma),blue=0.;
              if(enamel.z>enamel.x){
                blue=smoothstep(.01,.17,(atlas.z-atlas.x)*enamel.z/max(atlas.z*(enamel.z-enamel.x),1e-4))*(1.-smoothstep(.3,.45,bright))*smoothstep(.012,.03,atlas.z);
                atlas=mix(atlas,bright*vec3(.8,.52,.36),blue);
              }
              own=max(own,blue);
              // Drawn seams stay, the blotches of a stretched photo go.
              float even=min(1.15,bright/dot(enamel,luma));
              even=mix(even,1.,.7*smoothstep(.35,.7,even));
              enamelled=own;
              if(chosen.a>.5)diffuseColor.rgb=mix(atlas,chosen.rgb*even,own);
            }
          #endif`}
        float windowMask=${kind==='glass'?'1.':kind==='glazing'?'step(.84,bodyPos.y)':'0.'};
        vec3 face=normalize(cross(dFdx(bodyPos),dFdy(bodyPos)));
        float grime=0.,metal=0.,flakeBlur=0.,worn=clamp(carAge,0.,1.)*(1.-windowMask);
        vec3 carNormal=face;
        #ifndef FLAT_SHADED
          carNormal=normalize(transpose(carAxes)*vNormal)*(gl_FrontFacing?1.:-1.);
        #endif
        ${grime(kind)}
        ${pane?'':`
          if(windowMask<.5){
            // Dirt settles where the air is still: in occluded, creased and
            // downward-facing surfaces, and more on neglected cars.
            float still=clamp(carOcc.x*1.4-.22,0.,1.)*mix(1.,.3,clamp(carNormal.y,0.,1.))+carOcc.y*.7+clamp(-carNormal.y,0.,1.)*carOcc.x*.4;
            float soil=clamp(still,0.,1.)*mix(.12,.3,worn)${aged?'*.6':''};
            #ifdef USE_MAP
              soil*=.55;
            #endif
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.135,.095),soil);
            grime=clamp(max(grime*mix(.75,1.45,worn),soil),0.,1.);
            // Oxidised enamel chalks: lighter, greyer and flatter.
            float chalk=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(chalk)*1.08+.006,.2*worn);
          }`}
        ${kind==='paint'?`
          #ifdef USE_COLOR
            for(int i=0;i<4;i++)metal=max(metal,1.-step(.02,distance(vColor.rgb,carMetals[i])));
          #endif`:''}
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        // One coat of enamel has one gloss, whatever the scan recorded.
        roughnessFactor=mix(roughnessFactor,.36,enamelled*.8);
        roughnessFactor=mix(roughnessFactor,.86,grime);
        roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.52),.7*worn);
      `).replace('#include <lights_physical_fragment>',`
        #include <lights_physical_fragment>
        // Old enamel is duller, not matt: 2016 street photos show the sky in
        // the panels of thirty-year-old Ladas.
        material.clearcoat*=(1.-min(1.,grime*1.6))*mix(1.,.78,worn);
        material.clearcoatRoughness=mix(material.clearcoatRoughness,.115,worn);
        // A pane is flat, so it needs no distance floor. The floor spread the
        // sun over whole windscreens and turned them white from afar.
        if(windowMask>.5){
          material.roughness=min(material.roughness,.15);
          material.clearcoatRoughness=min(material.clearcoatRoughness,.045);
        }
        // Film on the paint kills the glint as well as the gloss.
        material.specularColorBlended*=1.-.55*grime;
        material.specularF90*=1.-.5*grime;
        // Flakes smaller than a pixel only widen the base highlight.
        material.roughness=min(1.,material.roughness+.1*flakeBlur);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        if(windowMask>.5){
          // Follow the rake of this pane, including upright rear windows.
          // A small crown broadens the reflection on flat exported glass.
          float bow=clamp((bodyPos.y-pane.x)/max(.05,pane.y-pane.x),0.,1.)-.5;
          vec3 paneNormal=carNormal;
          if(dot(paneNormal,bodyPos*vec3(1.,0.,1.))<0.)paneNormal=-paneNormal;
          float side=smoothstep(.55,.85,abs(paneNormal.x));
          vec3 curve=vec3(.15*bodyPos.x*(1.-side),.19*bow,.048*bodyPos.z*side);
          normal=normalize(carAxes*(paneNormal+curve));
        }
        ${kind==='paint'?`
          // Metallic flake: hashed cells tilt the base normal only. The
          // clearcoat keeps the unperturbed normal and stays smooth.
          if(carDetail>.5&&metal>.5&&windowMask<.5){
            vec3 cell=floor(bodyPos*330.);
            float crisp=1.-smoothstep(.35,1.,length(fwidth(bodyPos))*330.);
            vec3 tilt=vec3(grit(cell),grit(cell+19.1),grit(cell+43.7))-.5;
            normal=normalize(normal+carAxes*tilt*.55*crisp*(1.-grime));
            flakeBlur=1.-crisp;
          }else flakeBlur=metal*(1.-windowMask);`:''}
      `).replace('#include <clearcoat_normal_fragment_begin>',`
        #include <clearcoat_normal_fragment_begin>
        #ifdef USE_CLEARCOAT
          if(windowMask>.5)clearcoatNormal=normal;
        #endif
      `).replace('#include <opaque_fragment>',`
        vec3 eye=normalize(vViewPosition);
        vec3 ray=transformDirectionByInverseViewMatrix(reflect(-eye,normal),viewMatrix);
        float facing=clamp(1.-abs(dot(normal,eye)),0.,1.),edge=pow(facing,3.);
        // Schlick's term for a dielectric film, as glass and lacquer share.
        float fresnel=pow(facing,5.);
        // Clearcoat already dimmed the base by its Fresnel term. Return that
        // share as sky or street so the silhouettes brighten, not blacken.
        float coatShare=0.;
        #ifdef USE_CLEARCOAT
          coatShare=material.clearcoat*dot(Fcc,vec3(1./3.));
        #endif
        // A broad sky reflection keeps the body contours readable when
        // roaming cube captures are disabled on the low quality preset.
        float horizon=smoothstep(-.16,.42,ray.y);
        vec3 skyTint=mix(vec3(.64,.57,.49),vec3(.69,.85,1.),horizon);
        float ambient=clamp(length(outgoingLight)*.55,0.,.46);
        outgoingLight*=mix(.78,1.06,horizon);
        // Through dark glass the seats and door cards fall off below the
        // belt, while the headlining stays a little lighter.
        float rise=clamp((bodyPos.y-pane.x)/max(.05,pane.y-pane.x),0.,1.);
        if(windowMask>.5)outgoingLight*=mix(.55,1.1,smoothstep(.05,.8,rise));
        float open=1.-carOcc.x,specOpen=computeSpecularOcclusion(saturate(dot(normal,eye)),open,material.roughness);
        #if defined(OPAQUE)&&defined(RE_IndirectDiffuse)
          // Opaque traffic glass: look into a dark cabin with seat backs,
          // headrests and the wheel, parallax in the car frame. The player's
          // transparent glass shows the real interior instead.
          if(windowMask>.5&&carDetail>.5){
            float near=1.-smoothstep(24.,42.,length(vViewPosition));
            if(near>0.){
              vec3 view=-normalize(transpose(carAxes)*eye);
              vec4 inside=cabinView(bodyPos,view,(irradiance+iblIrradiance)*RECIPROCAL_PI);
              // Seen through two tinted panes, the street beyond is dim.
              vec3 beyond=skyTint*ambient;
              if(streetReady>.5)beyond=textureLod(streetSky,transformDirectionByInverseViewMatrix(normalize(carAxes*view),viewMatrix),2.).rgb;
              outgoingLight=mix(outgoingLight,mix(inside.rgb,beyond*.3,inside.w),near*(1.-edge)*.88);
            }
          }
        #endif
        outgoingLight+=skyTint*ambient*(.08+.22*edge)*(1.-windowMask)*(1.-grime)*open;
        // Fresh, clean enamel mirrors the street crisply; film and chalk blur
        // and dull it. The horizon and occlusion fades still apply below.
        float fresh=(1.-worn)*(1.-grime);
        float paintGloss=${aged?'.115':'mix(.14,.26,fresh)'}+.17*edge+.4*fresnel;
        // Keep the cabin visible head-on and cap the grazing reflection.
        float skyBand=smoothstep(-.09,.22,ray.y);
        float glassGloss=mix(.105,.235,skyBand)+.5*fresnel;
        float gloss=mix(paintGloss,glassGloss,windowMask)*(1.-grime)*mix(1.,.75,worn);
        if(streetReady>.5){
          float lod=mix(mix(1.75,.85,fresh),.35,windowMask);
          // Sharp glass takes the full street parallax, blurred paint most of it.
          vec3 pos=carWorld();float parallax=mix(.85,1.,windowMask);
          vec3 reflected=textureLod(streetSky,boxRay(pos,ray,streetCenter,streetBox,parallax),lod).rgb;
          if(streetMix<1.)reflected=mix(textureLod(lastSky,boxRay(pos,ray,lastCenter,lastBox,parallax),lod).rgb,reflected,streetMix);
          float luma=dot(reflected,vec3(.2126,.7152,.0722));
          reflected=mix(vec3(.85,.95,1.)*luma,reflected,mix(.75,.9,windowMask));
          reflected*=carHorizon(ray)*specOpen;
          // Smooth glass carries the sky colour even with a dark cabin behind it.
          reflected*=mix(vec3(1.),vec3(.81,.94,1.),windowMask);
          outgoingLight=mix(outgoingLight,reflected,gloss)+reflected*coatShare*.5*(1.-windowMask);
        }else{
          // Analytic sky-horizon-ground reflection when roaming street cubes
          // are disabled (low preset and phones) so glass stays glossy instead of flat grey.
          float daylight=clamp(length(irradiance+iblIrradiance)*.28,0.,1.25);
          float cloudBand=.88+.12*sin(ray.x*5.3+ray.z*3.7)*cos(ray.z*4.1-ray.x*2.9);
          vec3 groundRef=vec3(.13,.13,.14);
          vec3 horizonRef=mix(vec3(.78,.74,.68),vec3(.88,.93,1.),skyBand);
          vec3 zenithRef=vec3(.36,.54,.84)*cloudBand;
          vec3 synth=mix(groundRef,mix(horizonRef,zenithRef,smoothstep(.04,.55,ray.y)),smoothstep(-.12,.08,ray.y));
          vec3 reflected=synth*daylight*carHorizon(ray)*specOpen;
          reflected*=mix(vec3(1.),vec3(.82,.94,1.),windowMask);
          outgoingLight=mix(outgoingLight,reflected,gloss*mix(.52,.82,windowMask))+reflected*coatShare*.45*(1.-windowMask);
        }
        ${coatLamps}
        if(windowMask>.5){
          // Faded violet film on the back half only. Clear it from
          // the driving view along with the rest of the glass.
          #if defined(REAR_FILM) || defined(USE_INSTANCING)
            #ifdef USE_INSTANCING
              bool film=carAge>.31&&carAge<.55;
            #else
              bool film=opacity>=.2;
            #endif
            if(film)outgoingLight*=mix(vec3(1.),vec3(.56,.43,.66),smoothstep(.14,.29,bodyPos.z));
          #endif
          #ifndef OPAQUE
            // Keep the driver's clear view even at grazing angles.
            if(opacity>=.2){
              float tint=smoothstep(.0,.86,rise);
              diffuseColor.a=mix(opacity+.04,.86,edge)+.09*tint;
              #ifdef REAR_FILM
                diffuseColor.a=max(diffuseColor.a,.84*smoothstep(.14,.29,bodyPos.z));
              #endif
            }
          #endif
          outgoingLight+=vec3(.006,.009,.01)*smoothstep(.83,1.26,bodyPos.y);
          if(bodyPos.z>.9&&abs(face.x)<.65){
            float line=abs(fract(bodyPos.y*24.)-.5);
            float pixel=max(.02,fwidth(bodyPos.y)*24.);
            float wire=(1.-smoothstep(.0,pixel,line))*min(1.,.055/pixel)*(1.-smoothstep(.45,1.,pixel));
            outgoingLight*=1.-.42*wire;
          }
        }
        #include <opaque_fragment>
      `)
      carShading(s)
    }
    // Only these two smooth shells lack baked door reveals. Projecting
    // Samara mouldings onto textured doors doubles their seams.
    if(m.name==='material_12'||m.name==='.019')doorFinish(m)
    syncMaterialVariants(m)
  }
  finishes.clear()
}

// Measure each body's arches and glass in the vertex frame its shader sees,
// before the traffic snapshot clones the materials, and shade the tyres.
export function fitFinish(car:T.Group){
  car.updateMatrixWorld(true)
  const hubs=new Map<T.Object3D,T.Vector3>(),wheels=new Map<T.Material,T.Vector2[]>(),body=new Set<T.Material>()
  let radius=0
  const meshes:T.Mesh[]=[]
  car.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
  for(const mesh of meshes){
    let pivot:T.Object3D|undefined
    for(let node:T.Object3D|null=mesh;node&&node!==car;node=node.parent)if(node.name.startsWith('Wheel'))pivot=node
    const materials=([] as T.Material[]).concat(mesh.material)
    if(!pivot){for(const m of materials)body.add(m);continue}
    mesh.userData.rimSurface=true
    if(!hubs.has(pivot)){
      hubs.set(pivot,pivot.getWorldPosition(new T.Vector3()))
      const box=new T.Box3().setFromObject(pivot)
      radius=Math.max(radius,(box.max.y-box.min.y)/2)
    }
    const hub=mesh.worldToLocal(hubs.get(pivot)!.clone())
    for(const m of materials)wheels.set(m,[...wheels.get(m)??[],new T.Vector2(hub.y,hub.z)])
  }
  if(!hubs.size)return
  const zs=[...hubs.values()].map(h=>h.z),y=[...hubs.values()].reduce((a,h)=>a+h.y,0)/hubs.size
  const front=Math.min(...zs),rear=Math.max(...zs)
  for(const mesh of meshes){
    if(!(mesh.material instanceof T.MeshStandardMaterial)||!body.has(mesh.material))continue
    const m=mesh.material,classic=m.name==='Windows'||m.name==='CarBody'
    const frame=(v:T.Vector3)=>{
      mesh.worldToLocal(v)
      return classic?v.set(v.x,v.z,v.y-.24):v
    }
    const a=frame(new T.Vector3(0,y,front)),b=frame(new T.Vector3(0,y,rear)),top=frame(new T.Vector3(0,y+radius,front))
    m.userData.arches=[a.z,b.z,a.y,a.distanceTo(top)]
    const box=new T.Box3().setFromObject(mesh)
    m.userData.pane=[Math.max(.8,frame(new T.Vector3(0,box.min.y,0)).y),frame(new T.Vector3(0,box.max.y,0)).y]
  }
  // The 2107 shares its wheel texture with the underbody, and the ZAZ-968
  // builds procedural wheels of its own.
  if(car.name.startsWith('ЗАЗ-968'))return
  for(const [m,list] of wheels)if(m instanceof T.MeshStandardMaterial&&!body.has(m)&&m.name!=='Fittings')tyre(m,list,radius)
}

// Darker rubber, with grey-brown worn sidewalls over a near-black tread and
// a lettering band, and brake dust building up towards the rim lip.
function tyre(m:T.MeshStandardMaterial,list:T.Vector2[],radius:number){
  const hubs=Array.from({length:4},(_,i)=>list[Math.min(i,list.length-1)])
  m.customProgramCacheKey=()=>'tyre'
  m.onBeforeCompile=s=>{
    s.uniforms.hubs={value:hubs};s.uniforms.tyreRadius={value:radius}
    s.vertexShader='varying vec3 wheelPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwheelPos=position;')
    s.fragmentShader='varying vec3 wheelPos;\nuniform vec2 hubs[4];\nuniform float tyreRadius;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 hub=hubs[0];
      for(int i=1;i<4;i++)if(distance(wheelPos.yz,hubs[i])<distance(wheelPos.yz,hub))hub=hubs[i];
      float r=distance(wheelPos.yz,hub)/tyreRadius;
      float l=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      float rubber=1.-smoothstep(.045,.13,l);
      float wall=smoothstep(.35,.8,abs(normalize(cross(dFdx(wheelPos),dFdy(wheelPos))).x));
      float band=smoothstep(.8,.83,r)*(1.-smoothstep(.87,.9,r));
      vec3 worn=vec3(.034,.031,.028)*mix(.45,.75,smoothstep(.66,.78,r))*(1.+.35*band);
      vec3 rubberTone=mix(vec3(.012,.012,.013),worn,wall);
      #ifdef USE_MAP
        rubberTone=mix(diffuseColor.rgb,rubberTone,.55);
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,rubberTone,rubber);
      float dust=(1.-rubber)*(.1+.25*smoothstep(.38,.85,r));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.115,.08),dust);
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      roughnessFactor=mix(max(roughnessFactor,.34+.4*dust),.9,rubber);
      metalnessFactor*=1.-rubber;
    `)
  }
}

function texture(width:number,height:number,draw:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  const cap=device.mobile?Math.min(1,device.textureSize/Math.max(width,height)):1
  canvas.width=Math.max(1,Math.round(width*cap))
  canvas.height=Math.max(1,Math.round(height*cap))
  const c=canvas.getContext('2d')!
  if(cap<1)c.scale(canvas.width/width,canvas.height/height)
  draw(c)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return map
}

export function contactPatch(){
  const map=texture(256,512,c=>{
    function shadow(x:number,y:number,w:number,h:number,alpha:number){
      c.save();c.translate(x,y);c.scale(w,h)
      const g=c.createRadialGradient(0,0,0,0,0,1)
      g.addColorStop(0,'rgba(12,8,5,'+alpha+')')
      g.addColorStop(.54,'rgba(12,8,5,'+alpha*.88+')')
      g.addColorStop(1,'rgba(12,8,5,0)')
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
    }
    shadow(128,256,118,246,.7)
    for(const x of [65,191])for(const y of [143,369]){
      shadow(x,y,38,88,.57);shadow(x,y,17,29,.94)
    }
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2.8,5.6,4,4).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
  mesh.name='Underbody'
  const {position,uv}=mesh.geometry.attributes
  if(position instanceof T.BufferAttribute)position.setUsage(T.DynamicDrawUsage)
  // Pin the four painted peaks to the hubs for every wheelbase.
  const across=[0,65,128,191,256],along=[0,143,256,369,512]
  for(let i=0;i<25;i++)uv.setXY(i,across[i%5]/256,1-along[Math.floor(i/5)]/512)
  function update(x:number,y:number,z:number,yaw:number,model:number,support:WheelSupport,road:Surface){
    const [front,rear,half]=tracks[model],scale=model===7?.89:model===8?.81:1
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    mesh.position.set(x,y,z)
    mesh.rotation.y=-yaw
    for(let row=0;row<5;row++){
      const axle=row===1?front:row===3?-rear:(2-row)*1.4*scale
      for(let col=0;col<5;col++){
        const side=col%2?(col-2)*half:(col-2)*.7*scale
        const h=row%2&&col%2?support.contact(axle,side):
          road(x+axle*sin+side*cos,z-axle*cos+side*sin,y)+markLift
        // Avoid a curtain of shadow down the edge of a bridge.
        position.setXYZ(row*5+col,side,T.MathUtils.clamp(h-y,-.85,.85),-axle)
      }
    }
    position.needsUpdate=true
  }
  return {mesh,update}
}

const doorDecals=new Map<string,T.CanvasTexture>()
function doorFinish(m:T.MeshStandardMaterial){
  const key=m.name==='.019'?'019':'sedan'
  let decals=doorDecals.get(key)
  if(!decals){
    decals=texture(1024,384,c=>{
      c.scale(.5,.5)
      c.translate(1024,768);c.scale(490,-490)
      function strip(x:number,y:number,w:number,h:number,color:string){
        c.fillStyle=color;c.fillRect(x,y,w,h)
      }
      if(m.name==='.019'){
        c.strokeStyle='#261f1dd9';c.lineWidth=.009
        for(const [x,bottom] of [[-.867,-.827],[.23,.23],[1.026,.683]]){
          c.beginPath();c.moveTo(x,.883);c.lineTo(x,.71);c.lineTo(bottom,.355);c.stroke()
        }
        strip(-.827,.351,1.51,.01,'#312d28')
        strip(-.965,.298,1.633,.022,'#9f9e94')
        for(const x of [.082,.87])strip(x,.77,.162,.048,'#3a3331')
        strip(-1.38,.716,2.786,.013,'#4e4840')
        return
      }
      const front=-.74,back=1.11
      const seam=new Path2D()
      seam.moveTo(front,.89);seam.lineTo(front-.04,.38);seam.lineTo(front,.282)
      seam.lineTo(back-.27,.282);seam.lineTo(back-.25,.49)
      seam.lineTo(back,.69);seam.lineTo(back,.91)
      seam.moveTo(.26,.88);seam.lineTo(.24,.282)
      c.strokeStyle='#271e1bbb';c.lineWidth=.009;c.stroke(seam)
      strip(-.935,.463,1.87,.047,'#151a20')
      strip(-.935,.505,1.87,.009,'#676967')
      strip(-.93,.295,1.86,.016,'#29292b')
      strip(front,.823,back-front,.012,'#15171b')
    })
    doorDecals.set(key,decals)
  }
  const old=m.onBeforeCompile
  // Preserve the authored UVs. A second projection fits the trim to both sides.
  m.onBeforeCompile=(shader,renderer)=>{
    old.call(m,shader,renderer)
    shader.uniforms.doorTrim={value:decals}
    shader.fragmentShader='uniform sampler2D doorTrim;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(abs(bodyPos.x)>.53 && abs(normalize(cross(dFdx(bodyPos),dFdy(bodyPos))).x)>.68){
        vec4 trim=texture2D(doorTrim,bodyPos.zy*vec2(490./2048.,490./768.)+vec2(.5,0.));
        diffuseColor.rgb=mix(diffuseColor.rgb,trim.rgb,trim.a);
      }`)
  }
}

// One picture per number, so that traffic draws both plates of a car at once.
const plates=new Map<string,T.CanvasTexture>()
export function plate(number:string,kind:PlateKind='private'){
  let map=plates.get(kind+number)
  if(!map)plates.set(kind+number,map=texture(512,112,c=>drawPlate(c,number,kind,512,112)))
  const mesh=new T.Mesh(new T.BoxGeometry(.48,.104,.012),new T.MeshStandardMaterial({map,roughness:.44}))
  // Named so the occlusion bake leaves the number legible in its recess.
  mesh.name='Plate'
  if(kind==='private')mesh.material.userData.registration=number
  mesh.position.set(.009,.62,1.935)
  return mesh
}
