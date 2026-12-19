import {courtSurface} from './courtSurface.ts'
import {landingRows} from './platformFinish.ts'
import {platformColor} from './platformShader.ts'
import {bedrockColor,bedrockNormal,stoneWash} from './bedrock.ts'
import {beachTint,beachRelief} from './beachShader.ts'
import {riverWater,riverLight,blendRiver} from './riverWater.ts'
import {groundGrid,paint} from './groundGrid.ts'
import type {GroundData} from './groundWorker.ts'
export {paved} from './groundGrid.ts'

import {porchShader} from './porchShader.ts'
import {nightPower} from './lampGlow.ts'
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
import {aerial} from './aerial.ts'
import {lawnTone,lawnDetail,lawnRelief} from './lawnShader.ts'
import waves from '../assets/water_normal.png'
import {trackTexture,uploadOnce} from './uploadOnce.ts'
const loader=new T.TextureLoader()
export function texture(path:string,srgb=true){
  const map=trackTexture(loader.load(path))
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
  if(srgb)map.colorSpace=T.SRGBColorSpace
  return map
}
export const waterWaves=texture(waves,false)
const diffuse=[texture(grass),texture(tarmac),texture(stone),texture(dirt),texture(normal,false),waterWaves,texture(pavers),aerial]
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
  const rock=!!cell.stone
  if(cell.stone)geo.setAttribute('mineral',new T.BufferAttribute(cell.stone,1,true))
  const canvas=document.createElement('canvas')
  if(data){
    // Grass reads the worker-computed mask when present, allowing near pages
    // to use zero-copy ImageBitmap transfer and drop the canvas after upload.
    canvas.width=data.mask.width;canvas.height=data.mask.height
    const bitmap=(lod>0||data.lawn)&&canvas.getContext('bitmaprenderer')
    if(bitmap)bitmap.transferFromImageBitmap(data.mask)
    else{
      try{canvas.getContext('2d')!.drawImage(data.mask,0,0)}
      finally{data.mask.close()}
    }
  }else paint(w,cell,lod,canvas)
  const map=lod||data?.lawn?uploadOnce(new T.CanvasTexture(canvas)):new T.CanvasTexture(canvas)
  map.anisotropy=4
  const m=new T.MeshStandardMaterial({map,roughness:.88})
  m.userData.page=true
  // The stream releases the page material and its base mask on eviction.
  // Generated wear masks follow their page. The blank and scans stay shared.
  const wear=data?workerWear(cell,lod,data.wear):roadWear(w,cell,lod)
  if(wear&&wear!==blankWear)m.addEventListener('dispose',()=>wear.dispose())
  // Cache each geographic variant separately so normal city tiles keep a lean,
  // low-register fragment shader. Unify stop pads, stairwell cuts and river bank
  // silt via uniforms to eliminate mid-drive compiles without hurting fill rate.
  const hasWear=!!wear
  const pads=hasWear?landingRows(w,cell):[]
  const slots=hasWear?Math.max(18,18*Math.ceil(pads.length/18)):0
  const near=cell.i>=-2&&cell.i<=1&&cell.j>=-3&&cell.j<=0
  const festival=cell.i>=16&&cell.i<=18&&cell.j>=8&&cell.j<=9
  // Cut both sides of page seams from the same survey frame. Keep the
  // road above the tunnel opaque. Only the covered stair wells are open.
  const wells=cell.covers.filter(d=>d.portal)
  const cutSlots=Math.max(4,4*Math.ceil(wells.length/4))
  const cutRows=wells.flatMap(d=>{
    const [x,z]=d.p[0],a=d.angle!
    return [x,z,Math.cos(a),Math.sin(a),d.portal!.length/2-.06,d.portal!.depth/2-.135,0,0]
  })
  const cuts=`
    for(int k=0;k<${cutSlots};k++){
      if(k>=cutCount)break;
      vec4 well=cutRows[2*k],extent=cutRows[2*k+1];
      vec2 relative=st-well.xy;
      vec2 local=mat2(well.z,-well.w,well.w,well.z)*relative;
      if(abs(local.x)<extent.x && abs(local.y)<extent.y) discard;
    }`
  const beach=cell.areas.some(a=>a.type==='sand')
  const river=cell.water.length>0,bank=lod===0&&river
  m.customProgramCacheKey=()=>`ground-${slots}-${+rock}-${+beach}-${+river}-${+near}-${+hasWear}-${+festival}-${cutSlots}`
  m.onBeforeCompile=shader=>{
    const names=['sod','asphalt','paver','soil','grit','waves','stonePath','aerial']
    if(slots){
      const data=new Float32Array(slots*4)
      pads.forEach((row,i)=>data.set(row,i*4))
      shader.uniforms.padCount={value:pads.length}
      shader.uniforms.padRows={value:data}
    }
    const cutData=new Float32Array(cutSlots*8)
    cutData.set(cutRows)
    shader.uniforms.cutCount={value:wells.length}
    shader.uniforms.cutRows={value:cutData}
    if(river)shader.uniforms.hasBank={value:bank?1:0}
    if(wear)shader.uniforms.streetWear={value:wear}
    if(near||wear||beach||rock){
      shader.uniforms.scans={value:localColor.map}
      shader.uniforms.normals={value:localNormal.map}
    }
    names.forEach((name,i)=>shader.uniforms[name]={value:diffuse[i]})
    shader.uniforms.damp=damp;shader.uniforms.clockSec=time
    shader.uniforms.nightPower=nightPower
    const rockVarying=rock?'varying float stoneCover;\n':''
    shader.vertexShader=(rock?'attribute float mineral;\n'+rockVarying:'')+'attribute float pool;\n'+vert+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nterrainPosition = position; lightingPool = pool;'+(rock?'stoneCover = mineral;':''))
    shader.fragmentShader=rockVarying+vert+names.map(n=>'uniform sampler2D '+n+';').join('\n')+`
${wear||beach?scanSampling:near||rock?'uniform highp sampler2DArray scans, normals;':''}
${slots?`uniform int padCount; uniform vec4 padRows[${slots}];`:''}
uniform int cutCount; uniform vec4 cutRows[${2*cutSlots}];
uniform float damp;
${river?'uniform float hasBank; float bankMask(vec3 tint){return min(tint.r,tint.b)-tint.g;}':''}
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
 vec2 grout=abs(fract(camber/.448)-.5);
 float loop=1.-smoothstep(.012,.036,abs(length(grout)-.446));
 vec3 clockApron=texture2D(paver,camber*.394).rgb*vec3(1.48,1.37,1.24);
 clockApron*=1.-.31*loop-.26*smoothstep(.46,.494,max(grout.x,grout.y));
 foot=mix(foot,clockApron,1.-smoothstep(13.,16.,length(st-vec2(474.,-111.))));
 float sich=1.-smoothstep(14.,19.,length((st-vec2(-2621.,-808.))*vec2(.83,1.)));
 vec3 sand=texture2D(soil,st*.31).rgb*vec3(3.51,3.84,3.93);
 ground=mix(ground,mix(sand,texture2D(paver,st*.19).rgb*vec3(2.47,2.36,2.12),.65),sich);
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
 float lawn=1.-smoothstep(18.,26.,length(st-vec2(-3170.,-2391.)));
 ground=mix(ground,ground*vec3(1.53,2.04,.95),lawn);
 ${hasWear?roadShader+courtSurface:''}
 vec2 gPadRelief=vec2(0.);
 ${slots?`if(padCount>0){${platformColor} gPadRelief=padRelief;}`:''}
 ${lawnTone}
 ${hasWear?lawnDetail:''}
 ${festival?festivalPaving:''}
 vec3 surf=m.r*ground+m.g*road+m.b*foot+dry*max(0.,1.-m.r-m.b-m.g);
 surf=mix(surf,vec3(.56,.53,.45),marking*.9);
 ${river?`
 if(hasBank>.5){
 // Sample the same banks as the collision mask. Restrict the silt band to
 // unpaved land so hard quays and paths retain their surveyed boundaries.
 vec2 stepUV=vec2(1./${size+2}.);
 vec2 shoreX=vec2(stepUV.x,0.);
 vec2 shoreY=shoreX.yx;
 vec4 shore=vec4(
   bankMask(texture2D(map,vMapUv+shoreX).rgb),bankMask(texture2D(map,vMapUv-shoreX).rgb),
   bankMask(texture2D(map,vMapUv+shoreY).rgb),bankMask(texture2D(map,vMapUv-shoreY).rgb));
 float wash=smoothstep(.28,.83,max(max(shore.x,shore.y),max(shore.z,shore.w)))*(1.-smoothstep(.05,.35,max(m.g,m.b)));
 float grains=texture2D(soil,st*.54).r;
 float bank=wash*smoothstep(.018,.21,grains*.64+noiseVal.r);
 surf=mix(surf,vec3(.139,.111,.082)*(.48+grains*3.2+noiseVal.g*1.6),bank);
 }
 `:''}
 ${rock?bedrockColor:''}
 ${beach?beachTint:''}
 diffuseColor.rgb=mix(surf*shade*(1.-damp*.3),mix(vec3(.026,.115,.147),vec3(.021,.045,.041),boulevard),water);
 ${rock?stoneWash:''}
 `).replace('#include <aomap_fragment>',`
 #include <aomap_fragment>
 float exposure=mix(groundMask.a,1.,water);
 // The baked footprint belongs to the street, independent of camera orbit
 // and which nearby fixtures currently shade moving traffic.
 float lamps=lightingPool*nightPower*(1.-water);
 reflectedLight.indirectDiffuse+=lamps*diffuseColor.rgb*vec3(1.26,.59,.21);
 reflectedLight.indirectDiffuse*=exposure;
 reflectedLight.indirectSpecular*=mix(1.,exposure,.54);
 `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 float hardMask=clamp(m.g+m.b,0.,1.)*(1.-water);
 float puddleNoise=noiseVal.r*.58+noiseVal.g*.42;
 float puddle=damp*hardMask*smoothstep(.46,.67,puddleNoise)*${beach?'(1.-beachWeight)*':''}(1.-marking*.7);
 float film=damp*${beach?'(1.-beachWeight)*':''}smoothstep(.25,.85,m.g+m.b*.55)*(1.-marking*.75)*(1.-water);
 // Separate dry material sheen: worn stone pavers and bitumen aggregate catch
 // grazing sunlight while soil, grass and tile grout stay naturally matte.
 float paverLuma=clamp(dot(foot,vec3(.3,.59,.11))*2.2,0.,1.);
 float roadLuma=clamp(dot(road,vec3(.3,.59,.11))*3.1,0.,1.);
 float dryFootRough=mix(.86,.48,smoothstep(.28,.78,paverLuma)*(1.-.5*smoothstep(.46,.5,max(joint.x,joint.y))));
 float dryRoadRough=mix(.89,.58,smoothstep(.25,.75,roadLuma));
 float dryRough=m.r*.95+m.g*dryRoadRough+m.b*dryFootRough+(1.-clamp(m.r+m.g+m.b,0.,1.))*.96;
 dryRough=mix(dryRough,.72,marking*.9);
 float wetRough=mix(dryRough-damp*.42-film*.22,.028,puddle);
 roughnessFactor=mix(clamp(wetRough,.025,.98),.085,water);`)
      .replace('#include <opaque_fragment>',`#include <opaque_fragment>
 // Carry wet film + puddle mirror mask in unused opaque alpha. Sampling probes
 // in this shader would exceed the 16-sampler WebGL2 limit on high quality.
 // Values above 1 only survive on the HDR path. Rain keeps [0,1].
 gl_FragColor.a=${river?'water>.92?2.:':''}1.-max(film*.78,puddle);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec2 ripple=(texture2D(waves,st/17.+clockSec*vec2(.008,.013)).rg+texture2D(waves,vec2(dot(st,vec2(.094,.114)),dot(st,vec2(-.114,.094)))-clockSec*.014).rg)-1.;
 vec2 grain=(texture2D(grit,st*.21).rg-.5)*.46;
 ${near?`
 vec2 nTar=texture(normals,vec3(ruv,0.)).rg-.5;
 vec2 nPath=texture(normals,vec3(camber/3.94,1.)).rg-.5;
 grain=mix(grain,mix(nTar*.26,nPath*1.48,m.b),block);
 `:''}
 ${hasWear?roadNormals+lawnRelief+'grain+=courtRelief;':''}
 ${slots?'grain+=gPadRelief;':''}
 ${beach?beachRelief:''}
 // Procedural expanding raindrop rings inside wet puddles (zero extra textures).
 vec2 dropWave=vec2(0.);
 if(puddle>.02){
   vec2 pCell=floor(st*2.4);
   vec2 pFrac=fract(st*2.4)-.5;
   float pHash=fract(sin(dot(pCell,vec2(127.1,311.7)))*43758.5453);
   float pAge=fract(clockSec*1.35+pHash);
   vec2 pDelta=pFrac-(vec2(fract(pHash*13.7),fract(pHash*29.3))-.5)*.55;
   float pDist=length(pDelta);
   float pRing=sin((pDist-pAge*.52)*52.)*exp(-abs(pDist-pAge*.52)*16.)*(1.-pAge);
   dropWave=normalize(pDelta+vec2(.0001))*pRing*.18;
 }
 // Shallow films smooth asphalt grain; puddles level out into mirrors broken only by ripples.
 vec2 wetBump=mix(grain*.28+ripple*.047,ripple*.022+dropWave,puddle);
 vec2 bump=mix(mix(grain,wetBump,max(film,puddle)),ripple*.29,water);
 normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,bump.y));
 ${rock?bedrockNormal:''}`)
    if(river){
      shader.uniforms.riverLight=riverLight
      shader.fragmentShader='uniform vec4 riverLight;\n'+riverWater+shader.fragmentShader
        .replace('#include <tonemapping_fragment>',blendRiver)
        .replace('#include <fog_fragment>',`
          vec3 clearWater=gl_FragColor.rgb;
          #include <fog_fragment>
          gl_FragColor.rgb=mix(gl_FragColor.rgb,clearWater,overlap);`)
    }
    porchShader(shader)
  }
  const mesh=new T.Mesh(geo,m);mesh.receiveShadow=true
  if(data?.lawn)mesh.userData.lawn=data.lawn
  return mesh
}
