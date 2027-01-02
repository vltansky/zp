import {skyGlow} from './newYear/skyGlow.ts'
import {plantingPixels,rememberPlanting} from './plantingPixels.ts'
import {device} from './deviceProfile.ts'
import {cloudLight,skyLighting} from './skyLighting.ts'
import {bounceShader} from './bounceLight.ts'
import {courtSurface} from './courtSurface.ts'
import {landingRows} from './platformFinish.ts'
import {platformColor} from './platformShader.ts'
import {bedrockColor,bedrockNormal,stoneWash} from './bedrock.ts'
import {beachTint,beachRelief} from './beachShader.ts'
import {bankAngles,windCoordinates,riverWater,riverLight,riverSun,riverSunColor,blendRiver} from './riverWater.ts'
import {compactGroundLighting,groundGrid,paint,terrainMesh} from './groundGrid.ts'
import type {GroundData} from './groundWorker.ts'
export {paved} from './groundGrid.ts'

import {porchShader} from './porchShader.ts'
import {nightPower} from './lampGlow.ts'
import {roadStreaks,streakHead,streakUniforms} from './lampStreaks.ts'
import {mallPaving} from './frontageSurvey.ts'
import {festivalPaving} from './festivalPaving.ts'
import {blankWear,roadWear,workerWear} from './wear.ts'
import {roadShader,roadNormals,scanSampling} from './roadShader.ts'
import {localColor,localNormal} from './surfaceLayers.ts'
import * as T from 'three'
import type {Cell} from './geography.ts'
import {World,size} from './geography.ts'
import {winter} from './season.ts'
import {groundSnow,holidaySnow,ownSnow} from './snowCover.ts'
import {trailShader,trailUniforms} from './snowTrail.ts'
import {yardPages,ashShader,plainAshShader,ashOrigin,ashes,fluffGround,groundFluff,quietGrid} from './yardFluff.ts'
import grass from '../assets/grass_diffuse.png'
import tarmac from '../assets/asphalt_wear.webp'
import normal from '../assets/asphalt_normal.png'
import stone from '../assets/pavement_diffuse.png'
import dirt from '../assets/dirt_road_diffuse.png'
import pavers from '../assets/herringbone_diffuse.png'
import {aerial} from './aerial.ts'
import {aerialSampling} from './aerialSampling.ts'
import {lawnTone,lawnDetail,lawnRelief,lawnRim,soilDetail} from './lawnShader.ts'
import waves from '../assets/water_normal.png'
import {uploadOnce} from './uploadOnce.ts'
import {damp} from './wetness.ts'
import {puddleFunctions,puddleNormal,puddleSurface,puddleUniforms} from './puddles.ts'
import {aprilBlockAxis,aprilBlockTile,aprilRoadFinish} from './places/terrain/aprilBlockFinish.ts'
import {clonedTexture,sharedTexture} from './textureCache.ts'
export function texture(path:string,srgb=true){
  return clonedTexture(path,srgb)
}
export const waterWaves=sharedTexture(waves,false)
// A phone keeps the 512 px its flat predecessor used.
const wearScan=sharedTexture(tarmac,true,undefined,device.mobile?512:Infinity)
export const diffuse=[sharedTexture(grass),wearScan,sharedTexture(stone),sharedTexture(dirt),sharedTexture(normal,false),waterWaves,sharedTexture(pavers),aerial]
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
// Shared zero-filled buffers for tiles without bus stops or stairwells so
// all ground tiles share one uniform array layout and WebGL program.
const emptyPads=new Float32Array(18*4)
const emptyCuts=new Float32Array(4*8)
// The summer ground with its burnt fluff takes about 300 uniform vectors.
// WebGL2 promises 224, and a shader over the limit draws nothing at all.
const roomyUniforms=320
// Smooth value noise for metre-scale variation that no texture repeat shares.
// Ends with a line break: whatever follows may open with a #define, which must
// start its own line or the whole program is refused without a word.
export const groundNoise=`
float groundHash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float groundNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(groundHash(i),groundHash(i+vec2(1.,0.)),f.x),mix(groundHash(i+vec2(0.,1.)),groundHash(i+1.),f.x),f.y);
}
`
// One scan block differs from the next in hue, hardly in lightness, and paving
// loses its hue below. The red to green ratio is constant within a block: read
// it as the block's own tone. The mean is 1, and mipmaps fade it far away.
const paverTone=`
vec3 paverTone(vec3 c){return c*mix(1.3,.72,smoothstep(1.77,2.23,c.r/(c.g+.001)));}
`
// Only the old square has a fixed grid of joints. Street seams follow
// their own carriageways in the wear mask.
const pavingYears=device.mobile?`
 float _years=1.,_gap=0.;vec4 _speck=vec4(0.);`:`
 float _years=1.,_gap=0.;vec4 _speck=vec4(0.);
 if(m.g>.3){
   if(oldSquare>0.){
     vec2 lot=(camber+.22*(macro-.5))/vec2(23.,6.6);
     lot.x+=groundHash(vec2(floor(lot.y),3.))*7.;
     vec2 lotId=floor(lot),lotRim=(.5-abs(fract(lot)-.5))*vec2(23.,6.6);
     float year=groundHash(lotId+11.),joint=min(lotRim.x,lotRim.y);
     float jointPixel=.5*(length(stDx)+length(stDy));
     _years=mix(1.,mix(.92,1.08,year),oldSquare);
     // Some joints were poured with tar, others opened and filled with dust.
     float poured=(1.-smoothstep(.018,.034+jointPixel,joint))*smoothstep(.25,.6,groundNoise(st*.8+21.)+.7*(tar.r-.5));
     // The slabs of the old square have parted. Straw stands in the widest gaps.
     _gap=oldSquare*(1.-smoothstep(.0,.05+.15*groundNoise(st*1.9),joint+.05*(tar.r-.4)))*smoothstep(.25,.5,groundNoise(st*.45+9.));
     _years*=1.-.5*oldSquare*poured*step(.42,fract(year*7.3))*min(1.,.05/(.02+jointPixel));
   }
   // Spilt water and oil leave ragged dark blots, never two alike.
   float blot=groundNoise(st*vec2(.62,.47)+40.)*.62+groundNoise(st*2.6)*.26+groundNoise(st*8.)*.12;
   _years*=1.-(.16+.24*oldSquare)*smoothstep(.62,.74,blot+.14*(tar.r-.5));
   if(camDist<17.){
     vec2 g=st*2.7,cellId=floor(g);
     float a=groundHash(cellId),b=groundHash(cellId+17.);
     vec2 d=fract(g)-.2-.6*vec2(a,b);
     float r=mix(.012,.036,fract(b*9.1)),px=1.35*(length(stDx)+length(stDy));
     // One in seven is a butt: long, thin and pale.
     if(b>.86){d=vec2(d.x*a+d.y*sqrt(1.-a*a),d.y*a-d.x*sqrt(1.-a*a))*vec2(.36,1.5);r=.021;}
     float seen=step(.38,a)*(1.-smoothstep(11.,17.,camDist));
     float body=(1.-smoothstep(r-px,r+px,length(d)))*min(1.,r*r/(px*px));
     float under=(1.-smoothstep(r-px,r+px+.012,length(d-vec2(.022,.016))))*min(1.,r*r/(px*px));
     vec3 ink=b>.86?vec3(.42,.36,.27):mix(vec3(.05),vec3(.2,.19,.175),step(.3,fract(b*5.7)));
     _speck=vec4(mix(vec3(.022),ink,body),max(body,.6*under)*seen);
   }
 }`
// Only ruts and sheltered ground expose the substrate on inland winter
// pages. Keep the survey mask, wear and contact shadows in the same UVs.
// Take gradients before the branches so the edges filter like the centres.
const snowBase=`
 float paint=min(min(m.r,m.g),m.b);
 m.rb-=paint;
 float water=0.;
 ${lawnRim}
 vec2 mapDx=dFdx(vMapUv),mapDy=dFdy(vMapUv);
 float _fade=uGroundB.y>.5?microFade:0.;
 vec3 _wear=vec3(0.);
 if(_fade>0.)_wear=textureGrad(streetWear,vMapUv,mapDx,mapDy).rgb;
 bool protectedGround=underRoof(terrainPosition);
 vec3 base=vec3(.0753);
 if(protectedGround||(_fade>0.&&m.g+paint>.1)){
   vec3 tar=textureGrad(asphalt,st*.104,stDx*.104,stDy*.104).rgb;
   base*=clamp(2.*tar.r*(1.-.65*tar.g),.4,1.6);
 }
 if(protectedGround){
   vec3 path=textureGrad(paver,st*.26,stDx*.26,stDy*.26).rgb*.88;
   vec3 soilColor=textureGrad(soil,st*.42,stDx*.42,stDy*.42).rgb;
   base=mix(mix(soilColor,base,m.g),path,m.b);
   base=mix(base,vec3(.56,.55,.51),paint);
 }
 diffuseColor.rgb=base;
`
export function terrain(w:World,cell:Cell,lod:number,data?:GroundData){
  const geo=data?unpack(data):groundGrid(w,cell)
  compactGroundLighting(geo)
  if(!winter)geo.setAttribute('quiet',new T.BufferAttribute(data?.quiet??quietGrid(w,cell.i,cell.j),1,true))
  const rock=!!cell.stone
  if(cell.stone)geo.setAttribute('mineral',new T.BufferAttribute(cell.stone,1,true))
  let cover=data?.cover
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
    if(!lod&&!data?.planting){
      if(!winter)cover=new Uint8Array(canvas.width**2/16)
      if(cover||device.mobile)plantingPixels(canvas,cover)
    }
    let upload=canvas
    if(canvas.width>device.textureSize){
      const limit=device.textureSize
      upload=document.createElement('canvas')
      upload.width=upload.height=limit
      upload.getContext('2d')!.drawImage(canvas,0,0,limit,limit)
      if(!lod)rememberPlanting(upload,plantingPixels(canvas))
      canvas.width=canvas.height=0
    }
    map=uploadOnce(new T.CanvasTexture(upload))
  }
  if(!winter&&!lod&&cover){
    const page={cover,quiet:geo.getAttribute('quiet').array as Uint8Array}
    yardPages.set(cell,page)
    map.addEventListener('dispose',()=>{if(yardPages.get(cell)===page)yardPages.delete(cell)})
  }
  map.anisotropy=Math.min(4,device.anisotropy)
  const m=ownSnow(new T.MeshStandardMaterial({map,roughness:.88}))
  m.userData.page=true
  // The stream releases the page material and its base mask on eviction.
  // Generated wear masks follow their page. The blank and scans stay shared.
  const wear=data?workerWear(cell,lod,data.wear):roadWear(w,cell,lod)
  if(wear&&wear!==blankWear)m.addEventListener('dispose',()=>wear.dispose())
  // Keep the shader independent of page LOD, weather intensity and camera
  // position. Winter land can omit the layers hidden beneath the snow.
  const pads=wear?landingRows(w,cell):[]
  // Default array capacities cover every ordinary tile; denser future imports
  // scale up automatically instead of silently dropping platforms or portals.
  const padCap=Math.max(18,18*Math.ceil(pads.length/18))
  const near=cell.i>=-2&&cell.i<=1&&cell.j>=-3&&cell.j<=0
  const festival=cell.i>=16&&cell.i<=18&&cell.j>=8&&cell.j<=9
  // Cut both sides of page seams from the same survey frame. Keep the
  // road above the tunnel opaque. Only the covered stair wells are open.
  const wells=cell.covers.filter(d=>d.portal)
  const cutRows=wells.flatMap(d=>{
    const [x,z]=d.p[0],a=d.angle!
    return [x,z,Math.cos(a),Math.sin(a),d.portal!.length/2-.06,d.portal!.depth/2-.135,0,0]
  })
  // Each wall belongs to all pages its footprint touches.
  for(const b of cell.walls){
    const opening=w.rooms.get(b)?.groundOpening
    if(!opening)continue
    const {center,u,v,width,depth}=opening
    cutRows.push(...center,u,v,width/2,depth/2,0,0)
  }
  const cutCount=cutRows.length/8
  const cutCap=Math.max(4,4*Math.ceil(cutCount/4))
  const cuts=`
    if(cutCount>0){
      for(int k=0;k<${cutCap};k++){
        if(k>=cutCount)break;
        vec4 well=cutRows[2*k],extent=cutRows[2*k+1];
        vec2 relative=st-well.xy;
        vec2 local=mat2(well.z,-well.w,well.w,well.z)*relative;
        if(abs(local.x)<extent.x && abs(local.y)<extent.y) discard;
      }
    }`
  const beach=cell.areas.some(a=>a.type==='sand')
  const river=cell.water.length>0,bank=lod===0&&river
  const aprilFinish=aprilBlockTile(cell.i,cell.j)
  // Keep the full substrate where water can expose it. Rooms lay their own floor.
  const powder=winter&&!rock&&!river&&!beach&&!cell.areas.some(a=>a.type==='water')
  // Most summer pages have no river, yet each fragment carried its waves, banks
  // and shallows. uGroundA.z and .w already skipped them there, so a page with
  // water and its dry neighbour draw the same street.
  const dry=!winter&&!river
  const key=powder?'ground-snow':dry?'ground-dry':'ground'
  m.customProgramCacheKey=()=>padCap===18&&cutCap===4?key:`${key}-${padCap}-${cutCap}`
  m.onBeforeCompile=(shader,renderer)=>{
    const names=['sod','asphalt','paver','soil','grit','waves','stonePath','aerial']
    // Snow hides the asphalt grain. Its sampler carries the trail, because
    // this shader already uses all 16 that WebGL2 promises.
    const read=winter?names.filter(n=>n!=='grit'):names
    let padData=emptyPads
    if(pads.length){
      padData=new Float32Array(padCap*4)
      pads.forEach((row,i)=>padData.set(row,i*4))
    }
    shader.uniforms.padCount={value:pads.length}
    shader.uniforms.padRows={value:padData}
    let cutData=emptyCuts
    if(cutCount){
      cutData=new Float32Array(cutCap*8)
      cutData.set(cutRows)
    }
    shader.uniforms.cutCount={value:cutCount}
    shader.uniforms.cutRows={value:cutData}
    shader.uniforms.streetWear={value:wear??blankWear}
    shader.uniforms.scans=localColor
    shader.uniforms.normals=localNormal
    names.forEach((name,i)=>{if(read.includes(name))shader.uniforms[name]={value:diffuse[i]}})
    if(winter)Object.assign(shader.uniforms,trailUniforms)
    shader.uniforms.damp=damp;shader.uniforms.cloudLight=cloudLight;shader.uniforms.clockSec=time
    Object.assign(shader.uniforms,puddleUniforms)
    shader.uniforms.nightPower=nightPower
    Object.assign(shader.uniforms,streakUniforms)
    if(!winter)Object.assign(shader.uniforms,{groundFluff,ashOrigin,ashes,holidaySnow})
    shader.uniforms.riverLight=riverLight
    shader.uniforms.riverSun=riverSun
    Object.assign(shader.uniforms,skyGlow)
    shader.uniforms.riverSunColor=riverSunColor
    shader.uniforms.bankAngles=bankAngles
    // Feature toggles packed into 2 vec4s + LOD flag (0 extra samplers).
    // uGroundA: (rock, beach, river, bank); uGroundB: (near, wear, festival, aprilFinish).
    shader.uniforms.uGroundA={value:new T.Vector4(+rock,+beach,+river,+bank)}
    shader.uniforms.uGroundB={value:new T.Vector4(+near,Number(!!wear),+festival,+aprilFinish)}
    shader.uniforms.uLodNear={value:lod<2?1:0}
    shader.vertexShader='uniform vec4 uGroundA;\nuniform float uLodNear;\nattribute float mineral;\nvarying float stoneCover;\nattribute float pool;\n'+(winter?'':'attribute float quiet;\nvarying float quietGround;\n')+vert+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nterrainPosition = position; '+(winter?'':'quietGround=quiet; ')+'lightingPool = pool; stoneCover = uGroundA.x>.5?mineral:0.;')
    shader.fragmentShader='uniform vec4 uGroundA,uGroundB;\nuniform float uLodNear;\nvarying float stoneCover;\n'+(winter?'':(renderer.capabilities.maxFragmentUniforms<roomyUniforms?plainAshShader:ashShader)+'uniform float groundFluff,holidaySnow;\nvarying float quietGround;\n')+vert+read.map(n=>'uniform sampler2D '+n+';').join('\n')+`
${scanSampling}
uniform int padCount; uniform vec4 padRows[${padCap}];
uniform int cutCount; uniform vec4 cutRows[${2*cutCap}];
uniform float damp,cloudLight;
float bankMask(vec3 tint){return min(tint.r,tint.b)-tint.g;}
uniform float clockSec;
${windCoordinates}
uniform float nightPower;
${streakHead}${groundNoise}
${winter?trailShader:''}
${paverTone}
${puddleFunctions}
${aerialSampling}
${aprilBlockAxis+aprilRoadFinish}
${dry?'':`uniform vec4 riverLight;
${riverWater}`}
`+shader.fragmentShader.replace('#include <map_fragment>',`
 vec4 groundMask=texture2D(map,vMapUv);
 vec3 m=groundMask.rgb;
 vec2 st=terrainPosition.xz;
 vec2 stDx=dFdx(st),stDy=dFdy(st);
 ${cuts}
 float camDist=length(cameraPosition.xz-st);
 float microFade=1.-smoothstep(65.,95.,camDist);
 if(inProbe>.5)microFade=0.;
 ${powder?snowBase:`
 // A painted line is little more than one mask texel wide. Magnified, its
 // filtered slope looked like a soft glow, so cut it at half coverage and keep
 // one pixel of antialiasing. Paint alone pays for a cubic read, without which
 // the cut follows the texels in scallops. Minified lines and coarse masks
 // keep the plain coverage.
 float paint=min(min(m.r,m.g),m.b);
 float paintStep=fwidth(paint);
 float maskSide=float(textureSize(map,0).x);
 float marking=smoothstep(.22,.81,paint);
 float soft=maskSide<500.?1.:smoothstep(.12,.45,paintStep);
 vec2 paintDx=dFdx(vMapUv),paintDy=dFdy(vMapUv);
 if(paint>0.&&soft<1.){
   vec2 q=vMapUv*maskSide-.5,f=fract(q);q=floor(q)+.5;
   vec2 g=1.-f,w1=.6667-.5*f*f*(2.-f),w0=g*g*g/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3;
   vec2 s0=w0+w1,s1=w2+w3,p0=(q-1.+w1/s0)/maskSide,p1=(q+1.+w3/s1)/maskSide;
   vec3 ink=s0.y*(s0.x*textureGrad(map,p0,paintDx,paintDy).rgb+s1.x*textureGrad(map,vec2(p1.x,p0.y),paintDx,paintDy).rgb)
     +s1.y*(s0.x*textureGrad(map,vec2(p0.x,p1.y),paintDx,paintDy).rgb+s1.x*textureGrad(map,p1,paintDx,paintDy).rgb);
   // A phone stores a stripe in 2/3 of a texel. Keep a soft transition
   // across that range, including where a diagonal splits two texels.
   float cut=maskSide>1000.?.42:.24,rim=.7*paintStep+(maskSide>1000.?.01:.079);
   marking=mix(smoothstep(cut-rim,cut+rim,min(min(ink.r,ink.g),ink.b)),marking,soft);
 }
 // White ink raises all three weights. Without this the rim of every line
 // showed grass and paving through the asphalt.
 // Once the footprint spans a stripe, preserve fractional coverage.
 float roadPixel=max(length(stDx),length(stDy));
 marking=mix(marking,paint,smoothstep(.09,.32,roadPixel));
 m.rb-=paint;
 float water=smoothstep(.42,.85,min(m.r,m.b)-m.g);
${lawnRim}
 vec3 noiseVal=texture2D(soil,st*.065).rgb;
 // Every surface below is weighted by its own mask channel. Read the grass
 // and paving scans only where that channel is present.
 bool nearZone=uGroundB.x>.5&&length(st-vec2(55.,-170.))<200.;
 bool grassy=m.r>.002||nearZone,walkway=m.b>.002||nearZone;
 vec3 ground=vec3(0.);
 if(grassy)ground=textureGrad(sod,st*.18,stDx*.18,stDy*.18).rgb*vec3(1.85,1.33,1.5);
 // The wear scan is synthetic (data/asphalt_wear.py): red aggregate, green open
 // cracks, blue binder age. Cracks and repairs gather in some places and leave
 // others sound, so the 9.6 m repeat does not read. A second, 43 m wide read of
 // the same scan stains whole lanes.
 float macro=groundNoise(st*.047)*.6+groundNoise(st*.13+7.)*.4;
 float macroWide=groundNoise(st*.0113+3.);
 vec3 tar=texture2D(asphalt,st*mat2(.0955,.0417,-.0417,.0955)).rgb;
 vec3 tarWide=texture2D(asphalt,st*mat2(-.0127,.0195,-.0195,-.0127)).rgb;
 // Crumbs break the edge of every crack, and it closes for a stretch here and
 // there. Drawn evenly, the lines looked like ink. At a distance the grain
 // averages out.
 if(tar.g>.01)tar.g*=mix(.3,1.35,smoothstep(.38,.62,tar.r))*(.45+.7*groundNoise(st*1.7));
 // Stagger the two crack scales by local wear. The wide scan magnifies
 // every hairline fourfold, so keep it faint outside the old forecourt.
 float wearLevel=1.-smoothstep(.28,.66,macro);
 float cracked=tar.g*mix(.18,.74,wearLevel);
 // Nobody has resurfaced the circus square: cracks run all over it, and the
 // wide read supplies the long poured seams of the 2016 panorama.
 float oldSquare=1.-smoothstep(70.,95.,length(st-vec2(1850.,490.)));
 cracked=max(cracked,oldSquare*min(1.,1.8*max(tar.g,.4*tarWide.g*smoothstep(.3,.6,tar.r))));
 // Carriageways carry a few long seams from the wide read and stay mottled:
 // bitumen worn grey, soot and old spills run into each other.
 cracked=max(cracked,(1.-oldSquare)*min(1.,1.7*tarWide.g)*smoothstep(.35,.57,tar.r)*(.08+.24*wearLevel));
 float mottle=groundNoise(st*.83+31.)*.34+groundNoise(st*2.9+5.)*.36+groundNoise(st*7.3)*.12+tar.r*.18;
 // The scan keeps a faint rim along its cracks: a lip crumbled to dry grit.
 float crumble=smoothstep(.012,.045,tar.g)*(1.-smoothstep(.06,.25,tar.g))*smoothstep(.75,.35,macro);
 float tarTone=mix(1.,2.*tar.r,.85)*mix(1.,2.*tar.b,1.+.3*oldSquare)*mix(1.,2.*tarWide.b,.7)*(1.-.7*cracked)*mix(mix(.76,1.15,smoothstep(.3,.68,mottle)),1.,oldSquare);
 vec3 road=vec3(.0753);

 vec3 foot=vec3(0.),tile=vec3(0.);
 vec2 _slabRelief=vec2(0.);
 vec2 camber=vec2(.78*st.x+.626*st.y,-.626*st.x+.78*st.y);
 vec2 camberDx=vec2(.78*stDx.x+.626*stDx.y,-.626*stDx.x+.78*stDx.y);
 vec2 camberDy=vec2(.78*stDy.x+.626*stDy.y,-.626*stDy.x+.78*stDy.y);
${pavingYears}
 if(walkway){
   foot=textureGrad(paver,st*.26,stDx*.26,stDy*.26).rgb*.88;
   tile=paverTone(textureGrad(stonePath,camber/4.,camberDx/4.,camberDy/4.).rgb);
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
 float sich=0.;
 vec2 yardAxis=st-vec2(-2640.,-818.);
 if(dot(yardAxis,yardAxis)<8400.){
   // Pale gravel runs from the entrance tower across the square to the
   // belfry and along the lane of the trade suburb.
   vec2 wing=yardAxis-vec2(32.,23.);
   float reach=length(wing-vec2(30.,36.)*clamp(dot(wing,vec2(30.,36.))/2196.,0.,1.))+20.;
   wing=yardAxis-vec2(-7.,-15.);
   reach=min(reach,length(wing-vec2(-18.,-26.)*clamp(dot(wing,vec2(-18.,-26.))/1000.,0.,1.))+21.5);
   wing=yardAxis-vec2(-32.,-50.);
   reach=min(reach,length(wing-vec2(-32.,-7.5)*clamp(dot(wing,vec2(-32.,-7.5))/1080.,0.,1.))+21.);
   reach=min(reach,length(yardAxis-vec2(16.,6.)));
   sich=1.-smoothstep(21.5,26.5,reach+(noiseVal.g-.2)*4.);
 }
 if(sich>0.){
   vec3 sand=textureGrad(soil,st*.31,stDx*.31,stDy*.31).rgb*vec3(3.51,3.84,3.93);
   ground=mix(ground,mix(sand,textureGrad(paver,st*.19,stDx*.19,stDy*.19).rgb*vec3(2.47,2.36,2.12),.65)*vec3(1.32,1.4,1.5),sich);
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
   vec2 joint=fract(camber/.64)-.5;
   vec2 seam=smoothstep(.452,.5,abs(joint));
   foot*=1.-.24*microFade*smoothstep(.466,.5,max(abs(joint.x),abs(joint.y)));
   // No two slabs left the mould alike or settled level.
   float slabNear=walkway?1.-smoothstep(.12,.4,max(length(stDx),length(stDy))):0.;
   if(slabNear>0.){
     vec2 slabId=floor(camber/.64);
     float mould=groundHash(slabId),tip=groundHash(slabId+37.);
     foot*=1.+slabNear*.3*(mould-.5);
     // Sand and soot fill the seams, more in some places than in others.
     float dirt=max(seam.x,seam.y)*smoothstep(.3,.65,groundNoise(st*1.9));
     foot=mix(foot,vec3(.062,.056,.044),slabNear*.6*dirt);
     vec2 slope=.34*seam*sign(joint)+.07*(vec2(mould,tip)-.5);
     _slabRelief=slabNear*vec2(.78*slope.x-.626*slope.y,.626*slope.x+.78*slope.y);
   }
 }

 vec2 walk=camber-vec2(300.23,-383.7);
 float boulevard=(1.-smoothstep(9.,11.,abs(walk.x)))*smoothstep(11.,19.,walk.y)*(1.-smoothstep(173.,176.,walk.y));
 vec3 rose=mix(tile,vec3(dot(tile,vec3(.3,.59,.11))),.64)*vec3(1.01,.95,.96);
 foot=mix(foot,rose,boulevard);
 vec3 dry=texture2D(soil,st*.19).rgb*.65;
 float customBlock=0.;
 float shade=clamp(.53+noiseVal.g*1.7,.6,1.38);
 float _nearBlock=0.;
 vec2 _nearRuv=vec2(0.);
 if(uGroundB.x>.5){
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
   _nearBlock=block;_nearRuv=ruv;
 }
 float lawn=1.-smoothstep(18.,26.,length(st-vec2(-3170.,-2391.)));
 ground=mix(ground,ground*vec3(1.42,1.74,1.04),lawn);
 float _fade=0.,_roughPatch=0.,_bandWear=0.,_spall=0.,_resurfaced=0.,_loose=0.,_cover=0.,_living=0.,_turfRise=0.;
 vec3 _wear=vec3(0.),_exposed=vec3(0.),_leafDust=vec3(0.),_earth=vec3(0.);
 vec2 _laneUV=vec2(0.),_stoneUV=vec2(0.),_laneDx=vec2(0.),_laneDy=vec2(0.),_stoneDx=vec2(0.),_stoneDy=vec2(0.);
 vec2 _courtRelief=vec2(0.),_padRelief=vec2(0.);
 if(uGroundB.y>.5){
   ${roadShader+courtSurface}
   _fade=fade;_wear=wear;_laneUV=laneUV;_stoneUV=stoneUV;
   _laneDx=laneDx;_laneDy=laneDy;_stoneDx=stoneDx;_stoneDy=stoneDy;
   _exposed=exposed;_leafDust=leafDust;_earth=earth;
   _roughPatch=roughPatch;_bandWear=bandWear;_spall=spall;_resurfaced=resurfaced;_loose=loose;
   _courtRelief=courtRelief;
 }
 // The paving scans are pink clay. The city's slabs and setts are grey-mauve
 // (a* 1.5 to 3 in the August 2016 panoramas, 7 here). Finishes below this
 // line were matched to their own photographs and keep their colour.
 foot=mix(vec3(dot(foot,vec3(.2126,.7152,.0722))),foot,.5)*.93;
 // Two-tone pavers on the art walk. The mask follows the paving polygon
 // around the lawn and stops at the transition to the asphalt descent.
 if(st.x>486.&&st.x<512.&&st.y>175.&&st.y<370.&&m.b>.64){
   float border=smoothstep(.025,.245,m.g);
   float grey=dot(tile,vec3(.3,.59,.11));
   foot=grey*mix(vec3(1.46,1.39,1.27),vec3(1.23,.40,.27),border);
 }
 ${mallPaving}
 if(padCount>0){
   float fade=_fade,roughPatch=_roughPatch;
   vec3 exposed=_exposed;
   ${platformColor}
   _padRelief=padRelief;
 }
 ${lawnTone}
 if(uGroundB.y>.5){
   vec3 leafDust=_leafDust,earth=_earth;
   float loose=_loose;
   ${lawnDetail+soilDetail}
   _cover=cover;_living=living;_turfRise=turfRise;
 }
 if(uGroundB.z>.5){
   ${festivalPaving}
 }
 // Tens of metres of uneven ageing on every page and at any distance, so
 // asphalt, paving and sod stop repeating once the close-up wear fades out.
 // Keep the deliberately weathered circus square. On ordinary asphalt
 // the scan sits over separate wheel bands, oil stains and repair masks.
 // The upper end of the asphalt weight represents denser binder.
 // Keep the fine aggregate but suppress the grid of unrelated patch years.
 float sealed=smoothstep(.935,.998,m.g-max(m.r,m.b))*(1.-oldSquare);
 road*=mix(1.,tarTone,mix(.70-.30*sealed,1.,oldSquare));
 // Trodden paving carries the same stains and hairlines, only fainter.
 foot*=mix(1.,tarTone,.5)*vec3(.9,.92,1.);
 road*=mix(.74,1.17,macro)*mix(.87,1.1,macroWide)*mix(_years,1.,.84*sealed);
 road*=1.+.3*crumble*(1.-damp)*(1.-.8*sealed);
 foot*=mix(.87,1.08,macro);
 ground*=mix(vec3(1.08,1.03,.86),vec3(.9,.98,1.03),.55*macroWide+.45*macro);
 vec3 _aprilLayers=vec3(0.);
 if(uGroundB.w>.5){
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
     road=mix(road,road*vec3(.6,.63,.67),aprilLayers.y*.77);
     road=mix(road,oldAsphalt*1.12+vec3(.047,.036,.025)*(1.-.5*damp),aprilLayers.z*.62);
   }
   float curbFoot=apronDetail*smoothstep(3.44,3.75,abs(aprilUV.y))
     *(1.-smoothstep(4.58,5.24,abs(aprilUV.y)))*smoothstep(5.,18.,aprilUV.x)*(1.-smoothstep(212.,225.,aprilUV.x));
   foot=mix(foot,foot*vec3(.87,.91,.98)+vec3(.035,.026,.016),curbFoot*(.26+.58*noiseVal.r));
   _aprilLayers=aprilLayers;
 }
 // The asphalt scans are brown, and the warm sun made whole streets look like
 // packed earth. Bitumen and granite chips are neutral: keep the scans' relief
 // and a trace of their colour. The tint of the sun is balanced
 // where the light is added up.
 road=mix(vec3(dot(road,vec3(.2126,.7152,.0722))),road,.12)*mix(vec3(.95,1.,1.03),vec3(.97,1.,1.03),cloudLight);
 // Nobody sweeps the old square: fine warm dust lies over the binder.
 road*=mix(vec3(1.),vec3(1.05,.99,.88),oldSquare*(1.-.6*damp));
 // Dust fills the seams of the old square, and weeds root in tufts here and
 // there. One even green along a whole seam read as olive paint.
 float rooted=max(_gap,oldSquare*max(cracked,.6*crumble));
 if(rooted>.01){
   float tuft=smoothstep(.6,.78,groundNoise(st*4.3))*smoothstep(.45,.6,groundNoise(st*.31+5.));
   vec3 straw=mix(vec3(.052,.072,.024),vec3(.15,.12,.058),smoothstep(.4,.62,tar.r));
   road=mix(road,mix(vec3(.05,.047,.04),straw,tuft),rooted*mix(.4,.92,tuft));
 }
 road=mix(road,_speck.rgb,_speck.a);
 // Dust, sand and a damp line gather along the kerb. The wear map already
 // holds the edge band in green. Red marks holes and tyre tracks.
 float gutter=_wear.g*(1.-_wear.r)*_fade*smoothstep(.5,.9,m.g)*(1.-customBlock);
 if(gutter>0.){
   float silt=smoothstep(.1,.58,gutter+(macro-.5)*.9+(tar.r-.5)*1.1+(_earth.g-.115)*3.);
   road=mix(road,vec3(.146,.13,.106)*clamp(.45+_earth.g*4.8,.5,1.5),silt*(.7-.45*damp));
   road*=1.-.45*smoothstep(.5,.68,gutter)*smoothstep(.3,.6,macroWide+(tar.r-.5)*.5);
 }
 // The dirt scan behind 'shade' holds wheel ruts that drew stripes 15 m apart
 // over every street. Hard surfaces have their own stains.
 shade=mix(shade,.66,smoothstep(.3,.8,m.g)*(1.-customBlock));
 vec3 surf=m.r*ground+m.g*road+m.b*foot+dry*max(0.,1.-m.r-m.b-m.g);
 surf=mix(surf,vec3(.56,.55,.51)*mix(1.,tarTone,.45),marking*.9*(1.-.8*cracked)*mix(.72,1.,macro));
 ${dry?'':`float _shallow=0.;
 if(uGroundA.w>.5){
   // Sample the same banks as the collision mask. Restrict the silt band to
   // unpaved land so hard quays and paths retain their surveyed boundaries.
   vec2 stepUV=vec2(1./${size+2}.);
   vec2 shoreX=vec2(stepUV.x,0.);
   vec2 shoreY=shoreX.yx;
   vec4 shore=vec4(
     bankMask(texture2D(map,vMapUv+shoreX).rgb),bankMask(texture2D(map,vMapUv-shoreX).rgb),
     bankMask(texture2D(map,vMapUv+shoreY).rgb),bankMask(texture2D(map,vMapUv-shoreY).rgb));
   // Light penetrates the shallows on the water side of the same edge.
   _shallow=1.-smoothstep(.12,.86,min(min(shore.x,shore.y),min(shore.z,shore.w)));
   float wash=smoothstep(.28,.83,max(max(shore.x,shore.y),max(shore.z,shore.w)))*(1.-smoothstep(.05,.35,max(m.g,m.b)));
   float grains=texture2D(soil,st*.54).r;
   float bank=wash*smoothstep(.018,.21,grains*.64+noiseVal.r);
   surf=mix(surf,vec3(.139,.111,.082)*(.48+grains*3.2+noiseVal.g*1.6),bank);
 }`}
 vec3 _rFN=vec3(0.,1.,0.),_rW=vec3(0.),_rRP=vec3(0.);
 float _rMin=0.;
 if(uGroundA.x>.5){
   ${bedrockColor}
   _rFN=faceNormal;_rW=weightsRock;_rRP=rp;_rMin=mineral;
 }
 float _beachWeight=0.;
 vec2 _beachUV=vec2(0.);
 if(uGroundA.y>.5){
   ${beachTint}
   _beachWeight=beachWeight;_beachUV=beachUV;
 }
 vec3 waterTint=mix(vec3(.016,.062,.072),vec3(.021,.045,.041),boulevard);
 ${dry?'':`if(uGroundA.w>.5){
   waterTint=mix(waterTint,vec3(.085,.147,.105),_shallow*(1.-boulevard)*.68);
 }`}
 diffuseColor.rgb=mix(surf*mix(shade,1.,marking*damp)*(1.-damp*mix(.3+.2*smoothstep(.3,.8,m.g+m.b),-.2,marking)),waterTint,water);
 if(uGroundA.x>.5){
   ${stoneWash}
 }
 `}
 ${winter?groundSnow(powder):fluffGround+`
 // Brief holiday cover uses the same surface masks and keeps water and shelter clear.
 if(holidaySnow>0.&&!underRoof(terrainPosition)){
   float road=smoothstep(.1,.82,m.g+paint);
   float grain=snowNoise(st*1.3);
   vec3 powder=mix(vec3(.69,.76,.85),vec3(.86,.90,.96),grain);
   vec3 packed=mix(diffuseColor.rgb,vec3(.49,.55,.63),.55+.28*grain);
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(powder,packed,road),holidaySnow*(1.-smoothstep(.03,.51,water)));
 }
 `}
 `).replace('#include <aomap_fragment>',`
 #include <aomap_fragment>
 float exposure=mix(groundMask.a,1.,water);
 // Retain a contact core in direct light, including without a shadow map.
 if(st.x>452.&&st.x<572.&&st.y>174.&&st.y<806.){
   reflectedLight.directDiffuse*=mix(.34,1.,exposure);
 }else if(uLodNear>.5){
   reflectedLight.directDiffuse*=mix(daylightContact(groundMask.a),1.,water);
 }
 // Lit by the blue sky alone, shaded paving came out navy: L* 15 and b* -10.
 // A shaded road in one August 2016 panorama reads 24 and -5. Add the warm
 // light that sunlit surroundings return. The factors are matched by eye.
 // Under cloud neither the blue nor the sunlit surroundings are there.
 float sunny=smoothstep(.8,2.6,directionalLights[0].color.g);
 reflectedLight.indirectDiffuse*=mix(vec3(1.),mix(vec3(1.1,1.,.86)*mix(1.,1.5,sunny),vec3(1.05,1.,.93),cloudLight),vSkyLight.a);
 // A camera balances its white for the sun, and grey stone in full light comes
 // out grey: sunlit asphalt reads a* 0, b* 1 in the 2016 panoramas and read
 // 4 and 7 here. Balance most of the sun's tint on asphalt and paving alone,
 // so grass, walls and people stay warm. A low orange sun keeps its colour.
 vec3 key=max(directionalLights[0].color,vec3(.0001));
 float balance=.52*sunny*smoothstep(.2,.36,key.b/key.r)*(1.-water)*smoothstep(.2,.8,m.g+m.b);
 vec3 grey=mix(vec3(1.),dot(key,vec3(.2126,.7152,.0722))/key,balance);
 ${winter?`// Snow in shade is blue: it returns the sky and nothing else.
 reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.9,.98,1.12),snowLay);`:''}
 reflectedLight.directDiffuse*=grey;
 reflectedLight.directSpecular*=grey;
 // The baked footprint belongs to the street, independent of camera orbit
 // and which nearby fixtures currently shade moving traffic.
 float lamps=lightingPool*nightPower*(1.-water);
 reflectedLight.indirectDiffuse+=lamps*diffuseColor.rgb*vec3(1.26,.59,.21);
 reflectedLight.indirectDiffuse*=exposure;
 reflectedLight.indirectSpecular*=mix(1.,exposure,.54);
 // A rain cloud leaves no sun to glint, only the lamps after dark.
 reflectedLight.directSpecular*=1.-.88*min(1.,rainfall)*(1.-nightPower);
 // The image lighting is a clear sky. Under rain a wet street mirrors cloud.
 if(damp>0.)reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,vec3(dot(reflectedLight.indirectSpecular,vec3(.2126,.7152,.0722))),.9*damp);
 ${powder?roadStreaks('smoothstep(.3,.75,m.g+paint)*(1.-.5*snowLay)','mix(.34,.17,max(snowWet,_wear.g))')
   :roadStreaks('max(asphaltMask,.35*m.b*pavedCover)*(1.-water)*(1.-.8*spall)','mix(mix(.33,.19,clamp(.5*polish+.6*trackSheen,0.,1.)),.11,film)')}`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 ${powder?'float film=0.;roughnessFactor=mix(.95,.82,m.b);':`
 // The cyan sand mask contains both paving channels. Keep it porous,
 // along with soil and grass, even in rain. Paint overrides the road.
 float pavedCover=1.-_beachWeight;
 float asphaltMask=smoothstep(.35,.9,m.g)*pavedCover;
 float baseFinish=mix(.95-.21*damp,.82-.37*damp,m.b*pavedCover);
 // Tyres burnish bitumen while coarse aggregate and crumbled patches scatter
 // highlights. Keep broad macro variation active past the wear fade so wet
 // asphalt varies between smooth tracks/puddles and rougher damp aggregate.
 float bandWear=_bandWear,resurfaced=_resurfaced,fade=_fade,roughPatch=_roughPatch,spall=_spall;
 vec3 wear=_wear;
 float trackSheen=clamp(bandWear,0.,1.);
 float polish=clamp(.68-.52*(macro-.5)+.32*trackSheen+.14*resurfaced*fade-.22*roughPatch*fade-.38*spall+.23*_aprilLayers.x+.23*_aprilLayers.y-.67*_aprilLayers.z,.18,1.);
 // Paving holds a thinner, more broken film than bitumen. Road paint mirrors
 // as much sky as the asphalt beside it. With less, a bright mirrored sky
 // matched the bare paint and the lane marks vanished.
 float film=damp*(1.-water)*max(asphaltMask*polish,.4*m.b*pavedCover);
  // Tyre tracks glint towards a low sun; the rest of dry bitumen hardly shines.
  float dryTar=clamp(.94-.23*polish-.24*trackSheen+.09*spall,.41,.96);
 float wetTar=clamp(.58-.44*polish-.10*trackSheen+.12*spall,.09,.62);
 float tarFinish=mix(dryTar,wetTar,damp);
 float pavingFinish=mix(baseFinish,tarFinish,asphaltMask);
 roughnessFactor=mix(mix(pavingFinish,.64-.12*damp,marking),.12,water);
 ${puddleSurface(true)}
 `}
 ${winter?'roughnessFactor=mix(roughnessFactor,mix(.93,.6-.39*snowWet,smoothstep(.3,.75,m.g+paint)*(1.-.5*snowLay*_wear.g)),snowLay);':'roughnessFactor=mix(roughnessFactor,.96,fluff);'}`)
      .replace('#include <opaque_fragment>',`#include <opaque_fragment>
 // Carry the asphalt mask in unused opaque alpha. Sampling probes in this
 // shader would exceed the 16-sampler WebGL2 limit on high quality.
 // Values above 1 only survive on the HDR path. Rain keeps [0,1].
 gl_FragColor.a=${dry?'1.-film':'(uGroundA.z>.5&&water>.92)?2.:1.-film'};`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec2 grain=vec2(0.);
 ${winter?'':`if(microFade>0.){
   grain=(textureGrad(grit,st*.21,stDx*.21,stDy*.21).rg-.5)*.39*microFade;
 }`}
 ${powder?'vec2 bump=grain;':`
 if(uGroundB.x>.5&&_nearBlock>0.&&microFade>0.){
   vec2 nTar=textureGrad(normals,vec3(_nearRuv,0.),camberDx/3.24,camberDy/3.24).rg-.5;
   vec2 nPath=textureGrad(normals,vec3(camber/3.94,1.),camberDx/3.94,camberDy/3.94).rg-.5;
   grain=mix(grain,mix(nTar*.214,nPath*1.35,m.b)*microFade,_nearBlock);
 }
 if(uGroundB.y>.5){
   float fade=_fade,loose=_loose,bandWear=_bandWear,living=_living,cover=_cover;
   vec2 laneUV=_laneUV,stoneUV=_stoneUV,laneDx=_laneDx,laneDy=_laneDy,stoneDx=_stoneDx,stoneDy=_stoneDy;
   vec3 earth=_earth,leafDust=_leafDust;
   ${roadNormals}
   ${lawnRelief}
   grain+=_courtRelief;
 }
 grain+=_padRelief+_slabRelief*m.b*(1.-max(_wear.r,_wear.b));
 if(uGroundA.y>.5){
   float beachWeight=_beachWeight;
   vec2 beachUV=_beachUV;
   ${beachRelief}
 }
 // Reconstruct shallow relief in metres from existing masks. Convert the
 // screen gradient to world XZ so rotating the camera cannot flip the lip.
 float pitMask=smoothstep(.49,.75,min(_wear.r,_wear.g))*smoothstep(.10,.54,_wear.b);
 float relief=(.009*_resurfaced-.012*_spall-.045*pitMask-.003*cracked+.0015*marking)
   *smoothstep(.54,.92,m.g)*(1.-customBlock)*_fade;
 vec2 rise=vec2(dFdx(relief),dFdy(relief));
 float areaXZ=stDx.x*stDy.y-stDx.y*stDy.x;
 if(abs(areaXZ)>1.e-9){
   vec2 slope=(rise.x*vec2(stDy.y,-stDy.x)+rise.y*vec2(-stDx.y,stDx.x))/areaXZ;
   grain-=clamp(slope,vec2(-.16),vec2(.16))*(1.-smoothstep(.07,.28,roadPixel));
 }
 grain*=1.-.33*_aprilLayers.x-.52*_aprilLayers.y+.18*_aprilLayers.z;
 // Shallow films smooth asphalt grain at grazing angles. Keep the
 // reflected sky and point lights broken by the existing rain ripples.
 vec2 bump=grain;
 // A dry fragment has no wave contribution. Take derivatives outside
 // the mask so the wet edge keeps the same mip level and anisotropy.
 vec4 wind=windUV(st,clockSec);
 vec4 windDx=dFdx(wind),windDy=dFdy(wind);
 ${dry?'':`vec2 capUV=vec2(0.),frontUV=vec2(0.),capDx=vec2(0.),capDy=vec2(0.),frontDx=vec2(0.),frontDy=vec2(0.);
 if(uGroundA.z>.5){
   capUV=st/2.7+vec2(-.034,.018)*clockSec;
   frontUV=st*vec2(.095,.32)+vec2(.011,.052)*clockSec;
   capDx=dFdx(capUV);capDy=dFdy(capUV);
   frontDx=dFdx(frontUV);frontDy=dFdy(frontUV);
 }`}
 float filmRipple=film*microFade;
 if(filmRipple>0.||water>0.){
   vec2 swell=textureGrad(waves,wind.xy,windDx.xy,windDy.xy).rg-.5;
   vec2 chop=textureGrad(waves,wind.zw,windDx.zw,windDy.zw).rg-.5;
   vec2 ripple=swell+chop;
   vec2 waterSlope=ripple*.23;
   ${dry?'':`if(uGroundA.z>.5&&water>0.){
     vec2 capillary=textureGrad(waves,capUV,capDx,capDy).rg-.5;
     vec2 fronts=textureGrad(waves,frontUV,frontDx,frontDy).rg-.5;
     waterSlope+=capillary*.108+fronts*vec2(.07,.21);
   }`}
   bump=mix(mix(grain,grain*.28+ripple*.047,filmRipple),waterSlope,water);
   // Still water hides the aggregate completely.
   bump=mix(bump,ripple*.012,pool);
 }${puddleNormal}
 `}
 ${winter?'bump=mix(bump,bump*.18+snowSlope,snowLay);':'bump*=1.-.7*fluff;'}
 normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,bump.y));
 ${powder?'':`if(uGroundA.x>.5){
   vec3 faceNormal=_rFN,weightsRock=_rW,rp=_rRP;
   float mineral=_rMin;
   ${bedrockNormal}
 }`}`)
      .replace('#include <tonemapping_fragment>',powder||dry?'#include <tonemapping_fragment>':`
 float _riverOverlap=0.;
 if(uGroundA.z>.5){
   ${blendRiver.replace('#include <tonemapping_fragment>','')}
   _riverOverlap=overlap;
 }
 #include <tonemapping_fragment>`)
      .replace('#include <fog_fragment>',powder||dry?'#include <fog_fragment>':`
 vec3 clearWater=gl_FragColor.rgb;
 #include <fog_fragment>
 if(uGroundA.z>.5)gl_FragColor.rgb=mix(gl_FragColor.rgb,clearWater,_riverOverlap);`)
    skyLighting(shader)
    bounceShader(shader,'ground')
    shader.vertexShader=shader.vertexShader
      .replace('vSkyLight=vec4(1.-shelter*(.91*skyDay*skyReach),skyDay*skyReach);',
        'vSkyLight=uLodNear>.5?vec4(1.-shelter*(.91*skyDay*skyReach),skyDay*skyReach):vec4(1.,1.,1.,0.);')
      .replace('if(bounceReach>0.&&bounceSun.r>0.){',
        'if(uLodNear>.5&&bounceReach>0.&&bounceSun.r>0.){')
    porchShader(shader,false,false)
  }
  const mesh=new T.Mesh(geo,m);mesh.receiveShadow=true
  return mesh
}
