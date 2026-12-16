import {groundGrid,paint} from './groundGrid.ts'
import type {GroundData} from './groundWorker.ts'
export {paved} from './groundGrid.ts'

import {porchShader} from './porchShader.ts'
import {nightPower} from './lampGlow.ts'
import {festivalPaving} from './festivalPaving.ts'
import {blankWear,roadWear} from './wear.ts'
import {roadShader,roadNormals,scanSampling} from './roadShader.ts'
import {localColor,localNormal} from './surfaceLayers.ts'
import * as T from 'three'
import type {Cell} from './geography.ts'
import {World} from './geography.ts'
import grass from '../assets/grass_diffuse.png'
import tarmac from '../assets/asphalt_diffuse.png'
import normal from '../assets/asphalt_normal.png'
import stone from '../assets/pavement_diffuse.png'
import dirt from '../assets/dirt_road_diffuse.png'
import pavers from '../assets/herringbone_diffuse.png'
import {aerial} from './aerial.ts'
import {lawnTone,lawnDetail,lawnRelief} from './lawnShader.ts'
import waves from '../assets/water_normal.png'
const loader=new T.TextureLoader()
export function texture(path:string,srgb=true){
  const map=loader.load(path)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
  if(srgb)map.colorSpace=T.SRGBColorSpace
  return map
}
const diffuse=[texture(grass),texture(tarmac),texture(stone),texture(dirt),texture(normal,false),texture(waves,false),texture(pavers),aerial]
export const damp={value:0},time={value:0}
function unpack(data:GroundData){
  const geo=new T.BufferGeometry()
  geo.setIndex(new T.BufferAttribute(data.index,1))
  geo.setAttribute('position',new T.BufferAttribute(data.position,3))
  geo.setAttribute('normal',new T.BufferAttribute(data.normal,3))
  geo.setAttribute('uv',new T.BufferAttribute(data.uv,2))
  geo.setAttribute('pool',new T.BufferAttribute(data.pool,1))
  return geo
}
const vert='varying vec3 terrainPosition; varying float lightingPool;\n'
export function terrain(w:World,cell:Cell,lod:number,data?:GroundData){
  const geo=data?unpack(data):groundGrid(w,cell)
  const canvas=document.createElement('canvas')
  if(data){
    // Grass reads the original mask in canvas coordinates, including its border.
    canvas.width=data.mask.width;canvas.height=data.mask.height
    const bitmap=lod>0&&canvas.getContext('bitmaprenderer')
    if(bitmap)bitmap.transferFromImageBitmap(data.mask)
    else{
      try{canvas.getContext('2d')!.drawImage(data.mask,0,0)}
      finally{data.mask.close()}
    }
  }else paint(w,cell,lod,canvas)
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=4
  const m=new T.MeshStandardMaterial({map,roughness:.88})
  m.userData.page=true
  // The stream releases the page material and its base mask on eviction.
  // Generated wear masks follow their page. The blank and scans stay shared.
  const wear=roadWear(w,cell,lod,data?.street.walks)
  if(wear&&wear!==blankWear)m.addEventListener('dispose',()=>wear.dispose())
  // Cache each combination separately. Texture arrays keep the variant
  // with the home override and wear within WebGL2's 16 sampler minimum.
  const near=cell.i>=-2&&cell.i<=1&&cell.j>=-3&&cell.j<=0
  const festival=cell.i>=16&&cell.i<=18&&cell.j>=8&&cell.j<=9
  // Cut both sides of page seams from the same survey frame. Keep the
  // road above the tunnel opaque. Only the covered stair wells are open.
  const wells=cell.covers.filter(d=>d.portal)
  const cuts=wells.map(d=>{
    const [x,z]=d.p[0],a=d.angle!,c=Math.cos(a),s=Math.sin(a)
    return `{
      vec2 relative=st-vec2(${x},${z});
      vec2 local=mat2(${c},${-s},${s},${c})*relative;
      if(abs(local.x)<${d.portal!.length/2-.06} && abs(local.y)<${d.portal!.depth/2-.135}) discard;
    }`
  }).join('\n')
  m.customProgramCacheKey=()=>`ground-${+near}-${Number(!!wear)}-${+festival}-${cuts}`
  m.onBeforeCompile=shader=>{
    const names=['sod','asphalt','paver','soil','grit','waves','stonePath','aerial']
    if(wear)shader.uniforms.streetWear={value:wear}
    if(near||wear){
      shader.uniforms.scans={value:localColor.map}
      shader.uniforms.normals={value:localNormal.map}
    }
    names.forEach((name,i)=>shader.uniforms[name]={value:diffuse[i]})
    shader.uniforms.damp=damp;shader.uniforms.clockSec=time
    shader.uniforms.nightPower=nightPower
    shader.vertexShader='attribute float pool;\n'+vert+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nterrainPosition = position; lightingPool = pool;')
    shader.fragmentShader=vert+names.map(n=>'uniform sampler2D '+n+';').join('\n')+`
${wear?scanSampling:near?'uniform highp sampler2DArray scans, normals;':''}
uniform float damp;
uniform float clockSec;
uniform float nightPower;
`+shader.fragmentShader.replace('#include <map_fragment>',`
 vec4 groundMask=texture2D(map,vMapUv);
 vec3 m=groundMask.rgb;
 vec2 st=terrainPosition.xz;
 ${cuts}
 float marking=smoothstep(.22,.81,min(min(m.r,m.g),m.b));
 float water=smoothstep(.42,.85,min(m.r,m.b)-m.g);
 vec3 noiseVal=texture2D(soil,st*.065).rgb;
 vec3 ground=texture2D(sod,st*.18).rgb*vec3(1.85,1.33,1.5);
 vec3 road=texture2D(asphalt,st*.21).rgb*3.48;
 road*=.82+.4*texture2D(grit,st*.061).r;

 vec3 foot=texture2D(paver,st*.26).rgb*.88;
 vec2 camber=vec2(.78*st.x+.626*st.y,-.626*st.x+.78*st.y);
 vec3 tile=texture2D(stonePath,camber/4.).rgb;
 vec2 address=(st-vec2(-4114.,-3336.))/vec2(11445.,10563.);
 vec4 sceneColor=texture2D(aerial,vec2(address.x,1.-address.y));
 vec3 base=sceneColor.rgb;
 ground=mix(ground,base*.9,.36);
 float plaza=1.-smoothstep(26.,32.,length(st-vec2(474.,-111.)));
 plaza=max(plaza,1.-smoothstep(25.,28.,length(st-vec2(956.,205.))));
 vec2 islandOffset=st-vec2(-501.31,-831.66);
 vec2 islandUV=abs(vec2(dot(islandOffset,vec2(.633,-.774)),dot(islandOffset,vec2(.774,.633))));
 float kerbTiles=1.-smoothstep(0.,.38,max(islandUV.x-8.75,islandUV.y-2.91));
 foot=mix(foot,mix(tile,foot*.94,.58)*vec3(1.22,1.06,1.04),kerbTiles);
 float institute=1.-smoothstep(22.,24.,length(st-vec2(-3163.,-2445.)));
 foot=mix(foot,tile*vec3(1.14,.87,.76),plaza);
 // Pale interlocking pavers run all the way across the lawn to the entrance.
 foot=mix(foot,foot*vec3(1.68,1.46,1.29),institute);
 // Weathered light pavers on the clock apron and bare earth on the Sich square.
 vec2 grout=abs(fract(camber/.448)-.5);
 float loop=1.-smoothstep(.012,.036,abs(length(grout)-.446));
 vec3 clockApron=texture2D(paver,camber*.394).rgb*vec3(1.48,1.37,1.24);
 clockApron*=1.-.31*loop-.26*smoothstep(.46,.494,max(grout.x,grout.y));
 foot=mix(foot,clockApron,1.-smoothstep(13.,16.,length(st-vec2(474.,-111.))));
 float sich=1.-smoothstep(14.,19.,length((st-vec2(-2621.,-808.))*vec2(.83,1.)));
 vec3 sand=texture2D(soil,st*.31).rgb*vec3(3.51,3.84,3.93);
 ground=mix(ground,mix(sand,texture2D(paver,st*.19).rgb*vec3(2.47,2.36,2.12),.65),sich);
 float poliak=1.-smoothstep(60.,85.,length(st-vec2(123.,-440.)));
 foot=mix(foot,tile*vec3(1.14,1.24,1.31),poliak*.58);
 float school=1.-smoothstep(16.,17.,length(st-vec2(955.,1023.)));
 float band=fract((st.x+.14*st.y)/2.9);
 foot=mix(foot,tile*(band<.27?vec3(.19,.71,1.98):band<.68?vec3(1.3,1.21,.83):vec3(1.32,1.85,2.27)),school);
 vec2 joint=abs(fract(camber/.64)-.5);
 foot*=1.-.24*smoothstep(.466,.5,max(joint.x,joint.y));

 vec2 walk=camber-vec2(300.23,-383.7);
 float boulevard=(1.-smoothstep(9.,11.,abs(walk.x)))*smoothstep(11.,19.,walk.y)*(1.-smoothstep(173.,176.,walk.y));
 vec3 rose=mix(tile,vec3(dot(tile,vec3(.3,.59,.11))),.64)*vec3(1.01,.95,.96);
 foot=mix(foot,rose,boulevard);
 vec3 dry=texture2D(soil,st*.19).rgb*.65;
 float customBlock=0.;
 float shade=clamp(.53+noiseVal.g*1.7,.6,1.38);
 ${near?`
 float block=1.-smoothstep(99.,134.,length(st-vec2(0.,-144.)));
 vec2 relative=st-vec2(171.575,-220.3);
 vec2 inner=abs(vec2(dot(relative,vec2(.78,.626)),dot(relative,vec2(-.626,.78))));
 float court=1.-smoothstep(0.,9.,max(inner.x-34.,inner.y-49.));
 block=max(block,court);
 customBlock=block;
 vec2 ruv=camber/3.24;
 vec3 gritColor=mix(vec3(.163,.156,.15),texture(scans,vec3(ruv,0.)).rgb*vec3(2.69,3.74,4.95),.47);
 vec3 concrete=texture(scans,vec3(camber/3.94,1.)).rgb*vec3(.86,1.03,1.26);
 vec3 soilColor=texture(scans,vec3(st*.327,2.)).rgb*vec3(.81,.92,1.37);
 vec3 litter=texture(scans,vec3(st*.47,3.)).rgb*vec3(.48,.64,.49);
 ground=mix(ground,mix(litter,ground*vec3(1.33,1.52,1.12),.34),block);
 dry=mix(dry,soilColor,block);
 // Do not brighten the entire city to imitate the pale worn asphalt.
 // Blend at the measured verge and across the stamped paths in the yard.
 vec2 fromEnd=st-vec2(-2.89,-114.88);
 vec2 wing=vec2(dot(fromEnd,vec2(.62429,-.78119)),dot(fromEnd,vec2(.78119,.62429)));
 float onWing=smoothstep(-8.,2.,wing.x)*(1.-smoothstep(46.,58.,wing.x));
 float lane=onWing*(1.-smoothstep(2.16,2.79,abs(wing.y-6.03)));
 float inYard=onWing*smoothstep(-39.,-34.,wing.y)*(1.-smoothstep(-14.,-10.,wing.y));
 vec3 pathTone=vec3(1.24,1.27,1.36)*(1.+.26*inYard);
 foot=mix(foot,concrete*mix(vec3(1.),pathTone,max(lane,inYard)),block);
 // Keep wear on the main axis without washing out the grass on the island.
 float wheel=1.-smoothstep(.13,.61,abs(abs(inner.x-6.)-.79));
 float yardLane=1.-smoothstep(13.,18.,inner.y);
 foot=mix(foot,mix(concrete*1.22,gritColor,.13+.27*wheel*yardLane),court);
 ground*=1.-court*.28*(1.-smoothstep(.0,2.5,abs(inner.x-33.)));
 float repairMix=smoothstep(.135,.26,noiseVal.r)*.64;
 road=mix(road,mix(gritColor,concrete*.79,repairMix),block);
 road=mix(road,road*vec3(1.84,1.98,2.25),lane*.88);
 float contact=min(abs(wing.y+11.92),abs(wing.x-36.27));

 // Silty abrasion follows the inside long wing at No. 6. The narrow
 // mask leaves the school-side asphalt and internal drive independent.
 float fromPlinth=-11.91-wing.y;
 float yardWalk=smoothstep(.0,.14,fromPlinth)*(1.-smoothstep(1.56,3.08,fromPlinth));
 yardWalk*=smoothstep(1.15,3.81,wing.x)*(1.-smoothstep(35.76,36.28,wing.x));
 float abrasion=smoothstep(.12,.38,noiseVal.g*.74+noiseVal.r*.45);
 vec3 weatheredWalk=mix(foot*vec3(1.14,1.045,.957),gritColor*vec3(1.09,.94,.79),abrasion*.58);
 weatheredWalk*=1.+.17*(1.-smoothstep(.04,.35,fromPlinth));
 foot=mix(foot,weatheredWalk,yardWalk*.82);

 float erosion=(noiseVal.g-.14)*.29+(soilColor.g-.14)*.24;
 m.rgb=clamp(m+vec3(erosion,-erosion,-erosion)*block,0.,1.);
 shade=mix(shade,clamp(.65+noiseVal.g*1.72,.62,1.12),block);
 shade*=1.-.42*inYard*(1.-smoothstep(.02,.46,contact));
 `:''}
 float lawn=1.-smoothstep(18.,26.,length(st-vec2(-3161.,-2438.)));
 ground=mix(ground,ground*vec3(1.53,2.04,.95),lawn);
 ${wear?roadShader:''}
 ${lawnTone}
 ${wear?lawnDetail:''}
 ${festival?festivalPaving:''}
 vec3 surf=m.r*ground+m.g*road+m.b*foot+dry*max(0.,1.-m.r-m.b-m.g);
 surf=mix(surf,vec3(.56,.53,.45),marking*.9);
 diffuseColor.rgb=mix(surf*shade*(1.-damp*.3),mix(vec3(.026,.115,.147),vec3(.021,.045,.041),boulevard),water);
 `).replace('#include <aomap_fragment>',`
 #include <aomap_fragment>
 float exposure=mix(groundMask.a,1.,water);
 // Fade the terrain contribution under the four live point lights.
 float distant=smoothstep(8.,33.,distance(cameraPosition,terrainPosition));
 float lamps=lightingPool*nightPower*(.3+.7*distant)*(1.-water);
 reflectedLight.indirectDiffuse+=lamps*diffuseColor.rgb*vec3(1.26,.59,.21);
 reflectedLight.indirectDiffuse*=exposure;
 reflectedLight.indirectSpecular*=mix(1.,exposure,.54);
 `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 float film=damp*smoothstep(.35,.9,m.g)*(1.-marking)*(1.-water);
 roughnessFactor=mix(.91-damp*.57-film*.16,.12,water);`)
      .replace('#include <opaque_fragment>',`#include <opaque_fragment>
 // Carry the asphalt mask in unused opaque alpha. Sampling probes in this
 // shader would exceed the 16-sampler WebGL2 limit on high quality.
 gl_FragColor.a=1.-film;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec2 ripple=(texture2D(waves,st/17.+clockSec*vec2(.008,.013)).rg+texture2D(waves,st/6.-clockSec*.014).rg)-1.;
 vec2 grain=(texture2D(grit,st*.21).rg-.5)*.39;
 ${near?`
 vec2 nTar=texture(normals,vec3(ruv,0.)).rg-.5;
 vec2 nPath=texture(normals,vec3(camber/3.94,1.)).rg-.5;
 grain=mix(grain,mix(nTar*.214,nPath*1.35,m.b),block);
 `:''}
 ${wear?roadNormals+lawnRelief:''}
 // Shallow films smooth asphalt grain at grazing angles. Keep the
 // reflected sky and point lights broken by the existing rain ripples.
 vec2 bump=mix(mix(grain,grain*.28+ripple*.047,film),ripple*.48,water);
 normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,bump.y));`)
    porchShader(shader)
  }
  const mesh=new T.Mesh(geo,m);mesh.receiveShadow=true
  return mesh
}
