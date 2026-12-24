import {plantingPixels,rememberPlanting} from './plantingPixels.ts'
import {device} from './deviceProfile.ts'
import {skyLighting} from './skyLighting.ts'
import {bounceShader} from './bounceLight.ts'
import {courtSurface} from './courtSurface.ts'
import {landingRows} from './platformFinish.ts'
import {platformColor} from './platformShader.ts'
import {bedrockColor,bedrockNormal,stoneWash} from './bedrock.ts'
import {beachTint,beachRelief} from './beachShader.ts'
import {bankAngles,windCoordinates,riverWater,riverLight,riverSun,riverSunColor,blendRiver} from './riverWater.ts'
import {groundGrid,paint,terrainMesh} from './groundGrid.ts'
import type {GroundData} from './groundWorker.ts'
export {paved} from './groundGrid.ts'

import {porchShader} from './porchShader.ts'
import {nightPower} from './lampGlow.ts'
import {mallPaving} from './frontageSurvey.ts'
import {festivalPaving} from './festivalPaving.ts'
import {blankWear,roadWear,workerWear} from './wear.ts'
import {roadShader,roadNormals,scanSampling} from './roadShader.ts'
import {localColor,localNormal} from './surfaceLayers.ts'
import * as T from 'three'
import type {Cell} from './geography.ts'
import {World,size} from './geography.ts'
import grass from '../assets/grass_diffuse.png'
import tarmac from '../assets/asphalt_diffuse.png'
import normal from '../assets/asphalt_normal.png'
import stone from '../assets/pavement_diffuse.png'
import dirt from '../assets/dirt_road_diffuse.png'
import pavers from '../assets/herringbone_diffuse.png'
import {aerial,aerialSampling} from './aerial.ts'
import {lawnTone,lawnDetail,lawnRelief} from './lawnShader.ts'
import waves from '../assets/water_normal.png'
import {uploadOnce} from './uploadOnce.ts'
import {damp} from './wetness.ts'
import {puddleFunctions,puddleNormal,puddleSurface,puddleUniforms} from './puddles.ts'
import {aprilBlockAxis,aprilBlockTile,aprilRoadFinish} from './places/terrain/aprilBlockFinish.ts'
const loader=new T.TextureLoader()
export function texture(path:string,srgb=true){
  const map=loader.load(path)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=Math.min(4,device.anisotropy)
  if(srgb)map.colorSpace=T.SRGBColorSpace
  return map
}
export const waterWaves=texture(waves,false)
export const diffuse=[texture(grass),texture(tarmac),texture(stone),texture(dirt),texture(normal,false),waterWaves,texture(pavers),aerial]
export {damp}
export const time={value:0}
function unpack(data:GroundData){
  const geo=terrainMesh()
  geo.setAttribute('position',new T.BufferAttribute(data.position,3))
  geo.setAttribute('normal',new T.BufferAttribute(data.normal,3))
  if(data.skyLoss)geo.setAttribute('skyLoss',new T.BufferAttribute(data.skyLoss,3,true))
  geo.setAttribute('pool',new T.BufferAttribute(data.pool,1))
  return geo
}
const vert='varying vec3 terrainPosition; varying float lightingPool;\n'
// Smooth value noise for metre-scale variation that no texture repeat shares.
export const groundNoise=`
float groundHash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float groundNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(groundHash(i),groundHash(i+vec2(1.,0.)),f.x),mix(groundHash(i+vec2(0.,1.)),groundHash(i+1.),f.x),f.y);
}`
export function terrain(w:World,cell:Cell,lod:number,data?:GroundData){
  const geo=data?unpack(data):groundGrid(w,cell)
  const rock=!!cell.stone
  if(cell.stone)geo.setAttribute('mineral',new T.BufferAttribute(cell.stone,1,true))
  let map:T.Texture
  if(data&&typeof ImageBitmap!=='undefined'&&data.mask instanceof ImageBitmap&&(lod>0||data.planting)){
    const mask=data.mask
    // Key planting coverage on the ImageBitmap so lawns.ts hits the WeakMap
    // cache without touching a 2D canvas context.
    if(data.planting)rememberPlanting(mask as unknown as HTMLCanvasElement,data.planting)
    map=new T.Texture(mask)
    map.flipY=false
    map.needsUpdate=true
    if(device.mobile)map.onUpdate=()=>{mask.close();map.onUpdate=null}
    map.addEventListener('dispose',()=>mask.close())
  }else{
    const canvas=document.createElement('canvas')
    if(data){
      if(data.planting)rememberPlanting(canvas,data.planting)
      canvas.width=data.mask.width;canvas.height=data.mask.height
      try{canvas.getContext('2d')!.drawImage(data.mask,0,0)}
      finally{data.mask.close()}
    }else paint(w,cell,lod,canvas)
    // The synchronous fallback must retain grass coverage as well, even
    // when this page is first seen from outside the lawn radius.
    if(device.mobile&&!lod&&!data?.planting)plantingPixels(canvas)
    map=uploadOnce(new T.CanvasTexture(canvas))
  }
  map.anisotropy=Math.min(4,device.anisotropy)
  const m=new T.MeshStandardMaterial({map,roughness:.88})
  m.userData.page=true
  // The stream releases the page material and its base mask on eviction.
  // Generated wear masks follow their page. The blank and scans stay shared.
  const wear=data?workerWear(cell,lod,data.wear):roadWear(w,cell,lod)
  if(wear&&wear!==blankWear)m.addEventListener('dispose',()=>wear.dispose())
  // Cache each combination separately. Texture arrays keep the variant
  // with the home override and wear within WebGL2's 16 sampler minimum.
  const pads=wear?landingRows(w,cell):[]
  // Share one compiled variant across ordinary stop tiles. Denser future
  // imports receive larger arrays instead of silently dropping platforms.
  const slots=18*Math.ceil(pads.length/18)
  const near=cell.i>=-2&&cell.i<=1&&cell.j>=-3&&cell.j<=0
  const festival=cell.i>=16&&cell.i<=18&&cell.j>=8&&cell.j<=9
  // Cut both sides of page seams from the same survey frame. Keep the
  // road above the tunnel opaque. Only the covered stair wells are open.
  // The wells are uniforms, so every stairwell page shares one program.
  const wells=cell.covers.filter(d=>d.portal)
  const cutSlots=4*Math.ceil(wells.length/4)
  const cutRows=wells.flatMap(d=>{
    const [x,z]=d.p[0],a=d.angle!
    return [x,z,Math.cos(a),Math.sin(a),d.portal!.length/2-.06,d.portal!.depth/2-.135,0,0]
  })
  const cuts=cutSlots?`
    for(int k=0;k<${cutSlots};k++){
      if(k>=cutCount)break;
      vec4 well=cutRows[2*k],extent=cutRows[2*k+1];
      vec2 relative=st-well.xy;
      vec2 local=mat2(well.z,-well.w,well.w,well.z)*relative;
      if(abs(local.x)<extent.x && abs(local.y)<extent.y) discard;
    }`:''
  const beach=cell.areas.some(a=>a.type==='sand')
  const river=cell.water.length>0,bank=lod===0&&river
  const aprilFinish=aprilBlockTile(cell.i,cell.j)
  m.customProgramCacheKey=()=>`ground-${slots}-${+rock}-${+beach}-${+river}-${+bank}-${+near}-${Number(!!wear)}-${+festival}-${cutSlots}-${+(lod<2)}-${+aprilFinish}`
  m.onBeforeCompile=shader=>{
    const names=['sod','asphalt','paver','soil','grit','waves','stonePath','aerial']
    if(slots){
      const data=new Float32Array(slots*4)
      pads.forEach((row,i)=>data.set(row,i*4))
      shader.uniforms.padCount={value:pads.length}
      shader.uniforms.padRows={value:data}
    }
    if(cutSlots){
      const data=new Float32Array(cutSlots*8)
      data.set(cutRows)
      shader.uniforms.cutCount={value:wells.length}
      shader.uniforms.cutRows={value:data}
    }
    if(wear)shader.uniforms.streetWear={value:wear}
    if(near||wear||beach||rock){
      shader.uniforms.scans=localColor
      shader.uniforms.normals=localNormal
    }
    names.forEach((name,i)=>shader.uniforms[name]={value:diffuse[i]})
    shader.uniforms.damp=damp;shader.uniforms.clockSec=time
    Object.assign(shader.uniforms,puddleUniforms)
    shader.uniforms.nightPower=nightPower
    const rockVarying=rock?'varying float stoneCover;\n':''
    shader.vertexShader=(rock?'attribute float mineral;\n'+rockVarying:'')+'attribute float pool;\n'+vert+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nterrainPosition = position; lightingPool = pool;'+(rock?'stoneCover = mineral;':''))
    shader.fragmentShader=rockVarying+vert+names.map(n=>'uniform sampler2D '+n+';').join('\n')+`
${wear||beach?scanSampling:near||rock?'uniform highp sampler2DArray scans, normals;':''}
${slots?`uniform int padCount; uniform vec4 padRows[${slots}];`:''}
${cutSlots?`uniform int cutCount; uniform vec4 cutRows[${2*cutSlots}];`:''}
uniform float damp;
${bank?'float bankMask(vec3 tint){return min(tint.r,tint.b)-tint.g;}':''}
uniform float clockSec;
${windCoordinates}
uniform float nightPower;
${groundNoise}
${puddleFunctions}
${aerialSampling}
${aprilFinish?aprilBlockAxis+aprilRoadFinish:''}
`+shader.fragmentShader.replace('#include <map_fragment>',`
 vec4 groundMask=texture2D(map,vMapUv);
 vec3 m=groundMask.rgb;
 vec2 st=terrainPosition.xz;
 vec2 stDx=dFdx(st),stDy=dFdy(st);
 ${cuts}
 float camDist=length(cameraPosition.xz-st);
 float microFade=1.-smoothstep(65.,95.,camDist);
 float marking=smoothstep(.22,.81,min(min(m.r,m.g),m.b));
 float water=smoothstep(.42,.85,min(m.r,m.b)-m.g);
 vec3 noiseVal=texture2D(soil,st*.065).rgb;
 // Every surface below is weighted by its own mask channel. Read the grass
 // and paving scans only where that channel is present.
 bool grassy=m.r>.002${near?'||length(st-vec2(55.,-170.))<200.':''},walkway=m.b>.002${near?'||length(st-vec2(55.,-170.))<200.':''};
 vec3 ground=vec3(0.);
 if(grassy)ground=textureGrad(sod,st*.18,stDx*.18,stDy*.18).rgb*vec3(1.85,1.33,1.5);
 vec3 road=texture2D(asphalt,st*.21).rgb*3.48;
 road*=.82+.4*texture2D(grit,st*.061).r;

 vec3 foot=vec3(0.),tile=vec3(0.);
 vec2 camber=vec2(.78*st.x+.626*st.y,-.626*st.x+.78*st.y);
 vec2 camberDx=vec2(.78*stDx.x+.626*stDx.y,-.626*stDx.x+.78*stDx.y);
 vec2 camberDy=vec2(.78*stDy.x+.626*stDy.y,-.626*stDy.x+.78*stDy.y);
 if(walkway){
   foot=textureGrad(paver,st*.26,stDx*.26,stDy*.26).rgb*.88;
   tile=textureGrad(stonePath,camber/4.,camberDx/4.,camberDy/4.).rgb;
 }
 vec2 address=aerialUV(st);
 vec4 sceneColor=texture2D(aerial,address);
 float photoWeight=aerialWeight(address);
 ground=mix(ground,sceneColor.rgb*.9,.36*photoWeight);
 float plaza=1.-smoothstep(26.,32.,length(st-vec2(474.,-111.)));

 vec2 islandOffset=st-vec2(-501.31,-831.66);
 vec2 islandUV=abs(vec2(dot(islandOffset,vec2(.633,-.774)),dot(islandOffset,vec2(.774,.633))));
 float kerbTiles=1.-smoothstep(0.,.38,max(islandUV.x-8.75,islandUV.y-2.91));
 foot=mix(foot,mix(tile,foot*.94,.58)*vec3(1.22,1.06,1.04),kerbTiles);
 float institute=1.-smoothstep(22.,24.,length(st-vec2(-3161.,-2398.)));
 foot=mix(foot,tile*vec3(1.14,.87,.76),plaza);
 // The college plaza has grey interlocking setts in both archival views.
 vec2 collegeOffset=st-vec2(956.,205.);
 vec2 collegeUV=abs(vec2(dot(collegeOffset,vec2(.781,.625)),dot(collegeOffset,vec2(-.625,.781))));
 float collegeApron=1.-smoothstep(0.,.48,max(collegeUV.x-36.9,collegeUV.y-11.9));
 foot=mix(foot,vec3(dot(tile,vec3(.3,.59,.11)))*vec3(1.13,1.11,1.09),collegeApron);
 // Pale interlocking pavers run all the way across the lawn to the entrance.
 foot=mix(foot,foot*vec3(1.68,1.46,1.29),institute);
 // Weathered light pavers on the clock apron and bare earth on the Sich square.
 float clockWeight=1.-smoothstep(13.,16.,length(st-vec2(474.,-111.)));
 if(clockWeight>0.&&walkway){
   vec2 grout=abs(fract(camber/.448)-.5);
   float loop=1.-smoothstep(.012,.036,abs(length(grout)-.446));
   vec3 clockApron=textureGrad(paver,camber*.394,camberDx*.394,camberDy*.394).rgb*vec3(1.48,1.37,1.24);
   clockApron*=1.-.31*loop-.26*smoothstep(.46,.494,max(grout.x,grout.y));
   foot=mix(foot,clockApron,clockWeight);
 }
 float sich=1.-smoothstep(14.,19.,length((st-vec2(-2621.,-808.))*vec2(.83,1.)));
 if(sich>0.){
   vec3 sand=textureGrad(soil,st*.31,stDx*.31,stDy*.31).rgb*vec3(3.51,3.84,3.93);
   ground=mix(ground,mix(sand,textureGrad(paver,st*.19,stDx*.19,stDy*.19).rgb*vec3(2.47,2.36,2.12),.65),sich);
 }
 float poliak=1.-smoothstep(60.,85.,length(st-vec2(123.,-440.)));
 // The 2015 view across the 171A shop shows a pale stone strip between
 // a brick-red band toward the avenue and the neutral granite by the doors.
 vec2 apronAxis=st-vec2(98.36,-462.125);
 float sideWalk=abs(dot(apronAxis,vec2(-.632,.775)));
 float stripEdge=abs(sideWalk-20.84);
 float outerApron=smoothstep(20.76,20.91,sideWalk);
 float chalkLine=1.-smoothstep(.145,.18+min(.41,fwidth(stripEdge)),stripEdge);
 vec3 slab=mix(vec3(1.21,.83,.751),vec3(.98,1.01,1.068),outerApron);
 slab=mix(slab,vec3(1.7,1.69,1.59),chalkLine);
 float slabGrain=dot(mix(tile,foot,.17),vec3(.31,.56,.13));
 float splash=min(length(st-vec2(102.39,-415.94)),length(st-vec2(144.34,-463.78)));
 float dampEdge=1.-smoothstep(4.34,5.33,splash+(noiseVal.r-.28)*.56);
 foot=mix(foot,slab*slabGrain*1.23*(1.-.36*dampEdge),poliak*.91);
 if(microFade>0.){
   vec2 joint=abs(fract(camber/.64)-.5);
   foot*=1.-.24*microFade*smoothstep(.466,.5,max(joint.x,joint.y));
 }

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
 float lawn=1.-smoothstep(18.,26.,length(st-vec2(-3170.,-2391.)));
 ground=mix(ground,ground*vec3(1.53,2.04,.95),lawn);
 ${wear?roadShader+courtSurface:''}
 // Two-tone pavers on the art walk. The mask follows the paving polygon
 // around the lawn and stops at the transition to the asphalt descent.
 if(st.x>486.&&st.x<512.&&st.y>175.&&st.y<370.&&m.b>.64){
   float border=smoothstep(.025,.245,m.g);
   float grey=dot(tile,vec3(.3,.59,.11));
   foot=grey*mix(vec3(1.46,1.39,1.27),vec3(1.23,.40,.27),border);
 }
 ${mallPaving}
 ${slots?platformColor:''}
 ${lawnTone}
 ${wear?lawnDetail:''}
 ${festival?festivalPaving:''}
 // Tens of metres of uneven ageing on every page and at any distance, so
 // asphalt, paving and sod stop repeating once the close-up wear fades out.
 float macro=groundNoise(st*.047)*.6+groundNoise(st*.13+7.)*.4;
 float macroWide=groundNoise(st*.0113+3.);
 road*=mix(.8,1.13,macro)*mix(.9,1.08,macroWide);
 foot*=mix(.87,1.08,macro);
 ground*=mix(vec3(1.08,1.03,.86),vec3(.9,.98,1.03),.55*macroWide+.45*macro);
 ${aprilFinish?`
 vec2 aprilUV=aprilBlockUV(st);
 float apronDetail=1.-smoothstep(66.,121.,camDist);
 float asphaltHere=smoothstep(.29,.66,m.g)*(1.-water)*(1.-marking);
 vec3 aprilLayers=aprilRoadLayer(aprilUV,noiseVal.r,min(.18,fwidth(aprilUV.x)*.5))*asphaltHere;
 aprilLayers.yz*=apronDetail;
 float carriageway=1.-smoothstep(3.35,3.69,abs(aprilUV.y));
 if(aprilUV.x>4.&&aprilUV.x<225.&&asphaltHere>0.&&abs(aprilUV.y)<4.25){
   float roadStone=clamp(road.r*.92+.18,0.,1.);
   float mottled=groundNoise(aprilUV*vec2(.42,.82))*.62+groundNoise(aprilUV*vec2(3.4,6.2))*.38;
   vec3 oldAsphalt=road*vec3(.73,.84,1.03)*mix(.87,1.1,mottled);
   vec3 newBinder=road*vec3(.44,.54,.71)+roadStone*vec3(.005,.007,.011);
   road=mix(road,oldAsphalt,carriageway*asphaltHere*smoothstep(6.,16.,aprilUV.x)*(1.-smoothstep(212.,225.,aprilUV.x)));
   road=mix(road,newBinder,aprilLayers.x*.96);
   road=mix(road,road*vec3(.38,.42,.47),aprilLayers.y*.77);
   road=mix(road,oldAsphalt*1.12+vec3(.047,.036,.025)*(1.-.5*damp),aprilLayers.z*.62);
 }
 float curbFoot=apronDetail*smoothstep(3.44,3.75,abs(aprilUV.y))
   *(1.-smoothstep(4.58,5.24,abs(aprilUV.y)))*smoothstep(5.,18.,aprilUV.x)*(1.-smoothstep(212.,225.,aprilUV.x));
 foot=mix(foot,foot*vec3(.87,.91,.98)+vec3(.035,.026,.016),curbFoot*(.26+.58*noiseVal.r));
 `:''}
 vec3 surf=m.r*ground+m.g*road+m.b*foot+dry*max(0.,1.-m.r-m.b-m.g);
 surf=mix(surf,vec3(.56,.53,.45),marking*.9);
 ${bank?`
 // Sample the same banks as the collision mask. Restrict the silt band to
 // unpaved land so hard quays and paths retain their surveyed boundaries.
 vec2 stepUV=vec2(1./${size+2}.);
 vec2 shoreX=vec2(stepUV.x,0.);
 vec2 shoreY=shoreX.yx;
 vec4 shore=vec4(
   bankMask(texture2D(map,vMapUv+shoreX).rgb),bankMask(texture2D(map,vMapUv-shoreX).rgb),
   bankMask(texture2D(map,vMapUv+shoreY).rgb),bankMask(texture2D(map,vMapUv-shoreY).rgb));
 // Light penetrates the shallows on the water side of the same edge.
 float shallow=1.-smoothstep(.12,.86,min(min(shore.x,shore.y),min(shore.z,shore.w)));
 float wash=smoothstep(.28,.83,max(max(shore.x,shore.y),max(shore.z,shore.w)))*(1.-smoothstep(.05,.35,max(m.g,m.b)));
 float grains=texture2D(soil,st*.54).r;
 float bank=wash*smoothstep(.018,.21,grains*.64+noiseVal.r);
 surf=mix(surf,vec3(.139,.111,.082)*(.48+grains*3.2+noiseVal.g*1.6),bank);
 `:''}
 ${rock?bedrockColor:''}
 ${beach?beachTint:''}
 vec3 waterTint=mix(vec3(.016,.062,.072),vec3(.021,.045,.041),boulevard);
 ${bank?`
 waterTint=mix(waterTint,vec3(.085,.147,.105),shallow*(1.-boulevard)*.68);
 `:''}
 diffuseColor.rgb=mix(surf*shade*(1.-damp*.3),waterTint,water);
 ${rock?stoneWash:''}
 `).replace('#include <aomap_fragment>',`
 #include <aomap_fragment>
 float exposure=mix(groundMask.a,1.,water);
 // Retain a contact core in direct light, including without a shadow map.
 if(st.x>452.&&st.x<572.&&st.y>174.&&st.y<806.){
   reflectedLight.directDiffuse*=mix(.34,1.,exposure);
 }${lod<2?`else{
   reflectedLight.directDiffuse*=mix(daylightContact(groundMask.a),1.,water);
 }`:''}
 // The baked footprint belongs to the street, independent of camera orbit
 // and which nearby fixtures currently shade moving traffic.
 float lamps=lightingPool*nightPower*(1.-water);
 reflectedLight.indirectDiffuse+=lamps*diffuseColor.rgb*vec3(1.26,.59,.21);
 reflectedLight.indirectDiffuse*=exposure;
 reflectedLight.indirectSpecular*=mix(1.,exposure,.54);
 `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 // The cyan sand mask contains both paving channels. Keep it porous,
 // along with soil and grass, even in rain. Paint overrides the road.
 float pavedCover=${beach?'1.-beachWeight':'1.'};
 float asphaltMask=smoothstep(.35,.9,m.g)*pavedCover;
 float baseFinish=mix(.95-.21*damp,.82-.37*damp,m.b*pavedCover);
 // Tyres burnish bitumen while coarse aggregate and crumbled patches scatter
 // highlights. Keep broad macro variation active past the wear fade so wet
 // asphalt varies between smooth tracks/puddles and rougher damp aggregate.
 ${wear?'float trackSheen=clamp(bandWear,0.,1.);':''}
 float polish=clamp(.68-.52*(macro-.5)${wear?'+.32*trackSheen+.14*resurfaced*fade-.22*roughPatch*fade-.38*spall':''}${aprilFinish?'+.23*aprilLayers.x+.23*aprilLayers.y-.67*aprilLayers.z':''},.18,1.);
 float film=damp*asphaltMask*(1.-marking)*(1.-water)*polish;
 float dryTar=clamp(.92-.22*polish${wear?'-.19*trackSheen+.09*spall':''},.44,.96);
 float wetTar=clamp(.58-.44*polish${wear?'-.10*trackSheen+.12*spall':''},.09,.62);
 float tarFinish=mix(dryTar,wetTar,damp);
 float pavingFinish=mix(baseFinish,tarFinish,asphaltMask);
 roughnessFactor=mix(mix(pavingFinish,.64-.31*damp,marking),.12,water);
 ${puddleSurface(!!wear)}`)
      .replace('#include <opaque_fragment>',`#include <opaque_fragment>
 // Carry the asphalt mask in unused opaque alpha. Sampling probes in this
 // shader would exceed the 16-sampler WebGL2 limit on high quality.
 // Values above 1 only survive on the HDR path. Rain keeps [0,1].
 gl_FragColor.a=${river?'water>.92?2.:':''}1.-film;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec2 grain=vec2(0.);
 if(microFade>0.){
   grain=(textureGrad(grit,st*.21,stDx*.21,stDy*.21).rg-.5)*.39*microFade;
 }
 ${near?`
 if(block>0.&&microFade>0.){
   vec2 nTar=textureGrad(normals,vec3(ruv,0.),camberDx/3.24,camberDy/3.24).rg-.5;
   vec2 nPath=textureGrad(normals,vec3(camber/3.94,1.),camberDx/3.94,camberDy/3.94).rg-.5;
   grain=mix(grain,mix(nTar*.214,nPath*1.35,m.b)*microFade,block);
 }
 `:''}
 ${wear?roadNormals+lawnRelief+'grain+=courtRelief;':''}
 ${slots?'grain+=padRelief;':''}
 ${beach?beachRelief:''}
 ${aprilFinish?'grain*=1.-.33*aprilLayers.x-.52*aprilLayers.y+.18*aprilLayers.z;':''}
 // Shallow films smooth asphalt grain at grazing angles. Keep the
 // reflected sky and point lights broken by the existing rain ripples.
 vec2 bump=grain;
 // A dry fragment has no wave contribution. Take derivatives outside
 // the mask so the wet edge keeps the same mip level and anisotropy.
 vec4 wind=windUV(st,clockSec);
 vec4 windDx=dFdx(wind),windDy=dFdy(wind);
 ${river?`
 vec2 capUV=st/2.7+vec2(-.034,.018)*clockSec;
 vec2 frontUV=st*vec2(.095,.32)+vec2(.011,.052)*clockSec;
 vec2 capDx=dFdx(capUV),capDy=dFdy(capUV);
 vec2 frontDx=dFdx(frontUV),frontDy=dFdy(frontUV);`:''}
 float filmRipple=film*microFade;
 if(filmRipple>0.||water>0.){
   vec2 swell=textureGrad(waves,wind.xy,windDx.xy,windDy.xy).rg-.5;
   vec2 chop=textureGrad(waves,wind.zw,windDx.zw,windDy.zw).rg-.5;
   vec2 ripple=swell+chop;
   vec2 waterSlope=ripple*.23;
   ${river?`
   if(water>0.){
     vec2 capillary=textureGrad(waves,capUV,capDx,capDy).rg-.5;
     vec2 fronts=textureGrad(waves,frontUV,frontDx,frontDy).rg-.5;
     waterSlope+=capillary*.108+fronts*vec2(.07,.21);
   }`:''}
   bump=mix(mix(grain,grain*.28+ripple*.047,filmRipple),waterSlope,water);
   // Still water hides the aggregate completely.
   bump=mix(bump,ripple*.012,pool);
 }${puddleNormal}
 normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,bump.y));
 ${rock?bedrockNormal:''}`)
    if(river){
      shader.uniforms.riverLight=riverLight
      shader.uniforms.riverSun=riverSun
      shader.uniforms.riverSunColor=riverSunColor
      shader.uniforms.bankAngles=bankAngles
      shader.fragmentShader='uniform vec4 riverLight;\n'+riverWater+shader.fragmentShader
        .replace('#include <tonemapping_fragment>',blendRiver)
        .replace('#include <fog_fragment>',`
          vec3 clearWater=gl_FragColor.rgb;
          #include <fog_fragment>
          gl_FragColor.rgb=mix(gl_FragColor.rgb,clearWater,overlap);`)
    }
    if(lod<2){
      skyLighting(shader)
      bounceShader(shader,true)
    }
    porchShader(shader)
  }
  const mesh=new T.Mesh(geo,m);mesh.receiveShadow=true
  return mesh
}
