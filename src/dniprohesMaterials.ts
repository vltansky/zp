import {spillwayLight} from './spillwayLight.ts'
import {ownSnow} from './snowCover.ts'
import * as T from 'three'
import {damp,texture,time,waterWaves} from './surface.ts'
import {nightPower} from './lampGlow.ts'
import asphalt from '../assets/worn_asphalt.webp'
import asphaltN from '../assets/worn_asphalt_n.webp'
import fineAsphalt from '../assets/asphalt_diffuse.png'
import fineAsphaltN from '../assets/asphalt_normal.png'
import concrete from '../assets/cracked_concrete.webp'
import concreteN from '../assets/cracked_concrete_n.webp'
import pavement from '../assets/pavement_diffuse.png'
import pavementN from '../assets/pavement_normal.png'
import rock from '../assets/rock_face.webp'
import rockN from '../assets/rock_face_n.webp'

// Shared texture instances so all DniproHES materials stay light on GPU memory.
const wornMap=texture(asphalt),wornNorm=texture(asphaltN,false)
const fineMap=texture(fineAsphalt),fineNorm=texture(fineAsphaltN,false)
const concMap=texture(concrete),concNorm=texture(concreteN,false)
const paveMap=texture(pavement),paveNorm=texture(pavementN,false)
const rockMap=texture(rock),rockNorm=texture(rockN,false)

// Photorealistic bridge roadway shader driven by continuous deck UVs
// (x = chainage s in metres, y = lateral offset t in metres).
// Supports both 11.0 m (curb=5.5) and 13.4 m (curb=6.7) carriageways.
export function createRoadMaterial(curb:number,jointStep=16.17){
  const m=new T.MeshStandardMaterial({
    map:wornMap,
    normalMap:wornNorm,
    normalScale:new T.Vector2(.64,.64),
    roughness:.88,
    metalness:.03,
  })
  m.customProgramCacheKey=()=>'dniprohes-road-v2'
  m.onBeforeCompile=shader=>{
    shader.uniforms.uDetail={value:fineMap}
    shader.uniforms.uDetailN={value:fineNorm}
    shader.uniforms.uConc={value:concMap}
    shader.uniforms.uDamp=damp
    shader.uniforms.uCurb={value:curb}
    shader.uniforms.uJoint={value:jointStep}
    shader.vertexShader=`varying vec2 vDeckST;\n`+shader.vertexShader.replace(
      '#include <uv_vertex>',`
      #include <uv_vertex>
      vDeckST=uv;
      vMapUv=uv*vec2(.165,.165);
      vNormalMapUv=vMapUv;
    `)
    shader.fragmentShader=`
      uniform sampler2D uDetail, uDetailN, uConc;
      uniform float uDamp, uCurb, uJoint;
      varying vec2 vDeckST;
      float dHash(vec2 p){
        p=fract(p*vec2(123.34,456.21));
        p+=dot(p,p+45.32);
        return fract(p.x*p.y);
      }
      float dNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(dHash(i),dHash(i+vec2(1.,0.)),f.x),
                   mix(dHash(i+vec2(0.,1.)),dHash(i+vec2(1.,1.)),f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      float s=vDeckST.x, t=vDeckST.y, at=abs(t);
      float laneW=uCurb*.5;
      // Multi-scale non-repeating asphalt aggregate blend. Desaturate the worn
      // scan so autumn leaf specks read as mineral stone aggregate, not rust.
      vec3 wornRaw=texture2D(map,vDeckST*vec2(.165,.165)).rgb;
      float wornL=dot(wornRaw,vec3(.30,.55,.15));
      vec3 worn=mix(vec3(wornL),wornRaw,.14)*vec3(.96,.97,1.01);
      vec3 fineRaw=texture2D(uDetail,vDeckST*vec2(.46,.46)+vec2(.37,.19)).rgb;
      float fineL=dot(fineRaw,vec3(.30,.55,.15));
      vec3 fine=mix(vec3(fineL),fineRaw,.22)*2.65;
      vec3 macro=texture2D(uConc,vDeckST*vec2(.031,.050)).rgb;
      float macroVar=dNoise(vec2(s*.055,t*.18));
      vec3 col=mix(worn*.82,fine,.48);
      col=mix(col,col*(.85+.30*macro.g),.42);
      // Realistic cool-neutral weathered highway asphalt tone.
      col*=vec3(.88,.90,.93);

      // Subtle rectangular resurfaced asphalt patches typical of DniproHES.
      vec2 patchCell=floor(vec2(s/18.5,t/laneW));
      float patchId=dHash(patchCell);
      vec2 pf=fract(vec2(s/18.5,t/laneW));
      float patchMask=step(.78,patchId)*smoothstep(0.,.035,pf.x)*smoothstep(1.,.965,pf.x)
                     *smoothstep(0.,.06,pf.y)*smoothstep(1.,.94,pf.y);
      col=mix(col,col*.74+vec3(.016,.017,.02),patchMask*.76);

      // Polished wheel-track ruts across all four lanes.
      float dInner=abs(abs(at-laneW*.5)-.68);
      float dOuter=abs(abs(at-laneW*1.5)-.68);
      float rut=clamp(exp(-dInner*dInner*6.8)+exp(-dOuter*dOuter*6.8),0.,1.)*(.72+.28*macroVar);
      col*=1.-.18*rut;

      // Dark bitumen tar crack-sealing ribbons along longitudinal joints.
      float tarWave=sin(s*.61+t*1.1)*.042+sin(s*1.69-t*.8)*.018;
      float centerTar=1.-smoothstep(.016,.042,abs(t+tarWave*.35));
      float laneTar=1.-smoothstep(.014,.036,abs(at-laneW+tarWave*.45));
      float tar=max(centerTar*.55,laneTar*.44)*(.55+.45*dNoise(vec2(s*.35,t*.85)));
      col=mix(col,vec3(.028,.029,.032),tar*.66);

      // Transverse steel finger-plate expansion joints aligned with structural piers.
      float jt=abs(fract((s+uJoint*.5)/uJoint)-.5)*uJoint;
      float jointSteel=1.-smoothstep(.042,.072,jt);
      float jointApron=(1.-smoothstep(.072,.32,jt))*(1.-jointSteel);
      col=mix(col,macro*.48+vec3(.13,.125,.118),jointApron*.58);
      col=mix(col,vec3(.068,.070,.075),jointSteel*.92);

      // Curb-edge mineral grit, dust and rain-gutter darkening.
      float gutter=smoothstep(uCurb-.76,uCurb-.05,at);
      float gNoise=dNoise(vec2(s*.74,t*2.4));
      col=mix(col,vec3(.19,.18,.165)*(.72+.46*gNoise),gutter*.46);
      col*=1.-.22*smoothstep(uCurb-.25,uCurb-.02,at);

      // Scuffed 4-lane Ukrainian markings: double solid centerline, dashed lane
      // dividers and solid white edge lines with aggregate bleed-through.
      float dblCenter=(1.-smoothstep(.046,.066,abs(at-.105)))*step(at,.20);
      float dashCycle=fract(s/9.);
      float dashMask=smoothstep(.01,.04,dashCycle)*(1.-smoothstep(.33,.36,dashCycle));
      float laneDash=(1.-smoothstep(.044,.064,abs(at-laneW)))*dashMask;
      float edgeLine=1.-smoothstep(.050,.070,abs(at-(uCurb-.27)));
      float paint=max(max(dblCenter,laneDash),edgeLine)*(1.-jointSteel);
      float scuff=clamp(.16+.36*rut+.28*(1.-worn.g)+.18*macroVar,0.,.72);
      vec3 paintCol=vec3(.78,.765,.715)*(.88+.16*worn.g);
      col=mix(col,paintCol,paint*(1.-scuff*.52));

      // Rain wetness darkening and reflective wheel-rut puddles.
      float puddle=uDamp*clamp(rut*.85+gutter*.5+.25*macroVar,0.,1.);
      col*=1.-.36*uDamp-.14*puddle;
      diffuseColor.rgb=col;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float rS=vDeckST.x, rAt=abs(vDeckST.y), rLane=uCurb*.5;
      float rRut=clamp(exp(-pow(abs(abs(rAt-rLane*.5)-.68),2.)*6.8)+exp(-pow(abs(abs(rAt-rLane*1.5)-.68),2.)*6.8),0.,1.);
      float rJt=1.-smoothstep(.042,.072,abs(fract((rS+uJoint*.5)/uJoint)-.5)*uJoint);
      roughnessFactor=clamp(.90-.26*rRut-.38*rJt-uDamp*(.42+.32*rRut),.14,.96);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 fineN=texture2D(uDetailN,vDeckST*vec2(.44,.44)+vec2(.37,.19)).xyz*2.-1.;
      normal=normalize(normal+vec3(fineN.x*.22,0.,fineN.y*.22));
    `)
  }
  return m
}

// Weathered concrete sidewalk slab shader with 2.08 m expansion joints,
// subtle per-slab tonal variation, parapet edge grime and rain darkening.
export function createSidewalkMaterial(curb:number,half:number){
  const m=new T.MeshStandardMaterial({
    map:paveMap,
    normalMap:paveNorm,
    normalScale:new T.Vector2(.46,.46),
    roughness:.9,
  })
  m.customProgramCacheKey=()=>'dniprohes-walk-v2'
  m.onBeforeCompile=shader=>{
    shader.uniforms.uDamp=damp
    shader.uniforms.uCurb={value:curb}
    shader.uniforms.uHalf={value:half}
    shader.vertexShader=`varying vec2 vWalkST;\n`+shader.vertexShader.replace(
      '#include <uv_vertex>',`
      #include <uv_vertex>
      vWalkST=uv;
      vMapUv=uv*vec2(.32,.32);
      vNormalMapUv=vMapUv;
    `)
    shader.fragmentShader=`
      uniform float uDamp, uCurb, uHalf;
      varying vec2 vWalkST;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float s=vWalkST.x, at=abs(vWalkST.y);
      float slabId=floor(s/2.08);
      float slabVar=fract(sin(slabId*127.1)*43758.5453);
      float seam=1.-smoothstep(.016,.038,abs(fract(s/2.08)-.5)*2.08);
      float outerGrime=smoothstep(uHalf-.48,uHalf-.04,at);
      float curbEdge=1.-smoothstep(.04,.22,abs(at-uCurb));
      vec3 base=diffuseColor.rgb*vec3(1.04,1.01,.95)*(.92+.15*slabVar);
      base=mix(base,base*.58,seam*.62);
      base=mix(base,vec3(.24,.235,.21),outerGrime*.36);
      base=mix(base,vec3(.48,.46,.42),curbEdge*.25);
      base*=1.-.32*uDamp;
      diffuseColor.rgb=base;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.92-uDamp*.46,.32,.96);
    `)
  }
  return m
}

// Monumental weathered hydro-concrete shader with triplanar world-space mapping,
// horizontal board-formwork lift seams, vertical rain runoff stains and wet
// splash/algae darkening near both downstream (14.5 m) and upstream (48.5 m) water.
export function createDamConcreteMaterial(tailwater=14.5,headwater=48.5,vertexColors=false){
  const m=new T.MeshStandardMaterial({
    map:concMap,
    normalMap:concNorm,
    normalScale:new T.Vector2(.56,.56),
    roughness:.93,
    metalness:.02,
    vertexColors,
    side:vertexColors?T.DoubleSide:T.FrontSide,
  })
  m.customProgramCacheKey=()=>`dniprohes-concrete-v3-${+vertexColors}`
  m.onBeforeCompile=shader=>{
    shader.uniforms.uNight=nightPower
    shader.vertexShader=`
      ${vertexColors?'attribute float lightBay;':''}
      varying vec3 vDamPos;
      varying float bayCoord;
      varying vec3 vDamNorm;
    `+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec4 wp=instanceMatrix*vec4(position,1.);
        vec3 wn=normalize(mat3(instanceMatrix)*normal);
      #else
        vec4 wp=vec4(position,1.);
        vec3 wn=normalize(normal);
      #endif
      vDamPos=wp.xyz;
      bayCoord=${vertexColors?'lightBay':'-1.'};
      vDamNorm=wn;
      vec3 an=abs(wn);
      vMapUv=(an.y>.65?wp.xz:(an.x>.65?wp.zy:wp.xy))*.108;
      vNormalMapUv=vMapUv;
    `)
    shader.fragmentShader=spillwayLight+`
      uniform float uNight;
      varying vec3 vDamPos;
      varying float bayCoord;
      varying vec3 vDamNorm;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float y=vDamPos.y;
      float horiz=abs(vDamNorm.y);
      // Board-formed concrete pour lifts every 2.2 m.
      float lift=1.-smoothstep(.025,.09+fwidth(y),abs(fract(y/2.2)-.5)*2.2);
      lift*=1.-smoothstep(.14,.6,fwidth(y));
      // Vertical rain/mineral runoff streaks on upright concrete faces.
      // Long damp streaks and broad mineral stains persist when the cracks
      // in the concrete scan filter down to a single pixel.
      float span=dot(vDamPos.xz,vec2(.77,.64));
      vec2 runoff=vec2(span*.083,y*.006);
      float stain=texture2D(map,runoff).r;
      float mineralTone=texture2D(map,runoff*vec2(.28,2.6)+.34).g;
      float streakSeed=2.33-3.4*stain-.66*mineralTone;
      float streak=smoothstep(.42,1.24,streakSeed)*(1.-horiz);
      // Dark wet splash & algae band near downstream and upstream waterlines.
      float wetLow=1.-smoothstep(${(tailwater+.3).toFixed(1)},${(tailwater+5.6).toFixed(1)},y);
      float wetHigh=(1.-smoothstep(${(headwater+.2).toFixed(1)},${(headwater+2.6).toFixed(1)},y))
                   *smoothstep(${(headwater-5.5).toFixed(1)},${(headwater-1.5).toFixed(1)},y);
      float wet=max(wetLow,wetHigh*.72);
      if(bayCoord>=0.)wet=max(wet,.74*(1.-smoothstep(16.,26.,y+4.*stain)));
      float luma=dot(diffuseColor.rgb,vec3(.32,.52,.16));
      vec3 weathered=mix(diffuseColor.rgb,vec3(luma),.34);
      // Bright neutral base so vertexColors or instanceColor apply exact local tint cleanly.
      weathered=mix(vec3(.82,.81,.79),weathered*1.38,.56);
      weathered*=mix(.77,1.13,smoothstep(.06,.58,mineralTone));
      weathered*=1.-.16*lift*(1.-horiz)-.39*streak-.11*(1.-horiz);
      // Runoff cuts unevenly through the old mineral line above the splash zone.
      float tide=1.-smoothstep(.14,.45,abs(y-${(tailwater+3.1).toFixed(1)}+.83*stain));
      weathered+=vec3(.105,.101,.083)*tide*(1.-streak);
      weathered=mix(weathered,weathered*vec3(.31,.42,.39),wet*.93);
      float oxide=texture2D(map,vec2(span*.39,y*.013)).g;
      weathered*=vec3(.95,1.01,1.08)*(.76+.44*smoothstep(.08,.55,oxide));
      if(bayCoord>=0.){
        float edge=abs(fract(bayCoord+.5)-.5);
        float seam=smoothstep(.001,.012,edge)*(1.-smoothstep(.11,.22,edge));
        weathered*=1.-.48*seam;
        weathered+=vec3(.19,.22,.24)*smoothstep(.16,.49,stain);
        weathered*=.82+.43*smoothstep(.13,.47,mineralTone);
      }
      diffuseColor.rgb=weathered;
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if(bayCoord>=0.)totalEmissiveRadiance+=uNight*floodlight(bayCoord,vDamPos.y)*(.24+diffuseColor.rgb*1.65);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float wLow=1.-smoothstep(${(tailwater+.3).toFixed(1)},${(tailwater+4.8).toFixed(1)},vDamPos.y);
      roughnessFactor=mix(.94,.42,wLow);
    `)
  }
  return m
}

// Historic pink Armenian Artik volcanic tuff stone cladding for Viktor Vesnin's
// 1932 DniproHES-1 machine hall, with ashlar block coursing and rose-terracotta variation.
export function createTuffMaterial(){
  const m=new T.MeshStandardMaterial({
    map:rockMap,
    normalMap:rockNorm,
    normalScale:new T.Vector2(.48,.48),
    roughness:.89,
  })
  m.customProgramCacheKey=()=>'dniprohes-tuff-v2'
  m.onBeforeCompile=shader=>{
    shader.vertexShader=`varying vec3 vTuffPos; varying vec3 vTuffNorm;\n`+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec4 wp=instanceMatrix*vec4(position,1.);
        vec3 wn=normalize(mat3(instanceMatrix)*normal);
      #else
        vec4 wp=vec4(position,1.);
        vec3 wn=normalize(normal);
      #endif
      vTuffPos=wp.xyz;
      vTuffNorm=wn;
      vec3 an=abs(wn);
      vMapUv=(an.y>.65?wp.xz:(an.x>.65?wp.zy:wp.xy))*.18;
      vNormalMapUv=vMapUv;
    `)
    shader.fragmentShader=`varying vec3 vTuffPos; varying vec3 vTuffNorm;\n`+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float courseY=fract(vTuffPos.y/.64);
      float row=floor(vTuffPos.y/.64);
      float span=vTuffPos.x*.78+vTuffPos.z*.62;
      float blockX=fract((span+mod(row,2.)*.65)/1.32);
      float joint=max(1.-smoothstep(.02,.06,min(courseY,1.-courseY)),
                      1.-smoothstep(.015,.045,min(blockX,1.-blockX)));
      float tone=fract(sin(dot(vec2(floor((span+mod(row,2.)*.65)/1.32),row),vec2(12.9898,78.233)))*43758.5453);
      float luma=dot(diffuseColor.rgb,vec3(.33,.48,.19));
      // Authentic weathered rose-terracotta Armenian Artik tuff tone.
      vec3 rose=mix(vec3(.39,.22,.18),vec3(.55,.33,.27),tone*.62+luma*.38);
      float streak=smoothstep(.45,1.25,sin(vTuffPos.x*.41+vTuffPos.z*.37)+.5*sin(vTuffPos.x*1.1-vTuffPos.z*.9));
      rose*=1.-.26*joint*(1.-abs(vTuffNorm.y))-.12*streak*(1.-abs(vTuffNorm.y));
      diffuseColor.rgb=rose;
    `).replace('#include <color_fragment>','// Rose tuff tint already applied in map_fragment.')
  }
  return m
}

// Falling sheets and horizontal discharge share the river ripple field.
// Only the sheets stretch vertically, keeping gate stripes off the surface.
export function createSpillwayWaterMaterial(kind:'cascade'|'wake'){
  const m=new T.MeshStandardMaterial({
    roughness:.67,transparent:true,depthWrite:false,side:T.DoubleSide,
  })
  m.forceSinglePass=true
  // Active discharge carries foam, never settled snow.
  ownSnow(m)
  m.customProgramCacheKey=()=>'dniprohes-spill-'+kind
  m.onBeforeCompile=shader=>{
    shader.uniforms.uNight=nightPower
    shader.uniforms.uTime=time
    shader.uniforms.spillWaves={value:waterWaves}
    shader.vertexShader=(kind==='cascade'?'attribute float lightBay; varying vec2 poolLight;':'')+'varying vec2 spillUV, spillXZ;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      ${kind==='cascade'?'poolLight=vec2(lightBay,position.y);':''}
      spillUV=uv;
      spillXZ=position.xz;
    `)
    shader.fragmentShader=spillwayLight+`
      ${kind==='cascade'?'varying vec2 poolLight; uniform float uNight;':''}
      uniform float uTime;
      uniform sampler2D spillWaves;
      varying vec2 spillUV, spillXZ;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      float u=spillUV.x, v=spillUV.y;
      float downstream=v-uTime*.24;
      vec2 p=spillXZ*.041+vec2(.13,.21)*downstream;
      vec2 eddy=texture2D(spillWaves,p).rg-.5;
      vec2 fine=texture2D(spillWaves,p*3.7+eddy*.19+vec2(0.,downstream*.85)).rg-.5;
      float froth=smoothstep(-.14,.18,eddy.x+fine.y*.72);
      float rim=min(u,1.-u);
      ${kind==='cascade'?`
        vec2 jetUV=vec2(u*1.6+dot(spillXZ,vec2(.031,.019)),v*.53-uTime*.38);
        float strands=texture2D(spillWaves,jetUV+eddy*.067).r*2.-1.;
        // The transparent crest entrains air on the way down. The
        // broken roller at the foot carries the opaque foam downstream.
        float air=smoothstep(.04,.83,v+.18*eddy.x);
        froth=smoothstep(.09,.86,.07+.41*strands+.43*froth+.36*air+.25*eddy.y);
        float jet=smoothstep(.0,.12,rim+.14*eddy.y+.07*fine.x)*smoothstep(.0,.06,v);
        float impact=smoothstep(.52,.8,v);
        float tail=1.-smoothstep(.78,.98,v+.09*eddy.x);
        diffuseColor.rgb=mix(vec3(.018,.072,.091),vec3(.89,.97,1.),.04+.77*froth+.18*impact);
        diffuseColor.a=jet*tail*(.84+.16*froth);
      `:`
        float feather=smoothstep(0.,.09,rim+.05*eddy.x)*smoothstep(0.,.08,v);
        // Fan each jet out as it loses momentum. Preserve dark channels
        // between gates near the toe and merge them in the wake.
        float travel=v>=2.?0.:v;
        float channel=abs(fract(u*7.+.10*eddy.x+.34*travel*eddy.y)-.5);
        float plumeCore=1.-smoothstep(.18,.52,channel-.33*travel);
        vec2 drift=vec2(u*2.8,downstream*.86)+eddy*.23;
        float curl=texture2D(spillWaves,drift).r;
        float plume=1.-smoothstep(.18,.98,v+.42*eddy.y+.19*fine.x);
        float boil=smoothstep(.04,.96,.28*froth+.58*curl+.46*plumeCore-.46*travel);
        diffuseColor.rgb=mix(vec3(.023,.18,.20),vec3(.86,.96,1.),boil);
        diffuseColor.a=feather*plume*(.39+.61*boil)*(.57+.43*plumeCore)*(1.-smoothstep(.72,1.,v));
        // Raised spray shares the wake batch. Its V starts at two so the
        // translucent upper edge never joins the downstream foam.
        if(v>=2.){
          float height=v-2.;
          diffuseColor.rgb=vec3(.81,.91,.98);
          diffuseColor.a=feather*(.51+.47*froth)*(.54+.46*plumeCore)*(1.-smoothstep(.0,.91,height+.58*eddy.y+.24*curl+.12*fine.x));
        }
      `}
    `)
    if(kind==='cascade')shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      totalEmissiveRadiance+=uNight*floodlight(poolLight.x,poolLight.y)*(.02+.48*froth);
    `)
  }
  return m
}

export function createLampGlassMaterial(){
  const m=new T.MeshStandardMaterial({
    color:0xfff1d6,
    roughness:.32,
    emissive:0xffbe68,
    emissiveIntensity:1,
  })
  m.customProgramCacheKey=()=>'dniprohes-lamp-v2'
  m.onBeforeCompile=shader=>{
    shader.uniforms.uNight=nightPower
    shader.fragmentShader=`uniform float uNight;\n`+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance *= uNight * 3.5;'
    )
  }
  return m
}

// Reflective industrial curtain-wall glazing with subtle dark steel mullion grid.
export function createIndustrialGlassMaterial(hall=false){
  const m=new T.MeshStandardMaterial({
    color:0x2d4852,
    roughness:.17,
    metalness:.46,
  })
  m.customProgramCacheKey=()=>hall?'dniprohes-glass-hall':'dniprohes-glass-v3'
  m.onBeforeCompile=shader=>{
    shader.vertexShader=`varying vec3 vGlassPos;\n`+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vGlassPos=(instanceMatrix*vec4(position,1.)).xyz;
      #else
        vGlassPos=position;
      #endif
    `)
    shader.uniforms.uNight=nightPower
    shader.fragmentShader=`uniform float uNight; varying vec3 vGlassPos;\n`+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float gx=abs(fract((vGlassPos.x*.78+vGlassPos.z*.62)/1.45)-.5)*1.45;
      float gy=abs(fract(vGlassPos.y/1.85)-.5)*1.85;
      float mullion=max(1.-smoothstep(.04,.08,gx),1.-smoothstep(.04,.08,gy));
      float paneVar=fract(sin(dot(floor(vec2((vGlassPos.x*.78+vGlassPos.z*.62)/1.45,vGlassPos.y/1.85)),vec2(12.989,78.233)))*43758.545);
      vec3 skyTint=mix(vec3(.13,.24,.29),vec3(.24,.38,.44),paneVar*.55+.35*smoothstep(20.,42.,vGlassPos.y));
      diffuseColor.rgb=mix(skyTint,vec3(.07,.085,.095),mullion*.85);
    `).replace('#include <emissivemap_fragment>',`
      ${hall?`
        float band=1.-smoothstep(28.,30.,vGlassPos.y);
        totalEmissiveRadiance+=uNight*(vec3(.34,.105,.012)+band*vec3(2.1,1.12,.29))*(.65+.35*paneVar)*(1.-.84*mullion);
      `:`totalEmissiveRadiance+=uNight*vec3(.16,.105,.05)*(.32+.68*paneVar)*(1.-mullion);`}
    `).replace('#include <color_fragment>','// Glazing tinted in map_fragment.')
  }
  return m
}
