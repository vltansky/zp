import * as T from 'three'
import {device} from './deviceProfile.ts'
import {texture} from './surface.ts'
import asphalt from '../assets/worn_asphalt.webp'
import asphaltN from '../assets/worn_asphalt_n.webp'

// Deterministic 32-bit hash for reproducible procedural bridge textures.
function hash(x:number,y:number,seed:number){
  let h=(x*374761393+y*668265263+seed*1442695041)|0
  h=Math.imul(h^(h>>>13),1274126177)
  return ((h^(h>>>16))>>>0)/4294967296
}

function makeCanvas(size:number){
  const c=document.createElement('canvas')
  c.width=c.height=size
  return c
}

function makeTexture(canvas:HTMLCanvasElement,srgb:boolean){
  const t=new T.CanvasTexture(canvas)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=Math.min(8,device.anisotropy)
  t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
  t.needsUpdate=true
  return t
}

// Convert a scalar height field [0..1] into a tangent-space normal map.
function normalFromHeight(height:Float32Array,size:number,strength:number){
  const c=makeCanvas(size),ctx=c.getContext('2d')!
  const img=ctx.createImageData(size,size),d=img.data
  const at=(x:number,y:number)=>height[((y+size)%size)*size+((x+size)%size)]
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=(at(x+1,y)-at(x-1,y))*strength
    const dy=(at(x,y+1)-at(x,y-1))*strength
    const len=Math.hypot(dx,dy,1)
    const k=(y*size+x)*4
    d[k]=Math.round((-dx/len*.5+.5)*255)
    d[k+1]=Math.round((-dy/len*.5+.5)*255)
    d[k+2]=Math.round((1/len*.5+.5)*255)
    d[k+3]=255
  }
  ctx.putImageData(img,0,0)
  return makeTexture(c,false)
}

function buildConcreteMaps(){
  const size=256,c=makeCanvas(size),ctx=c.getContext('2d')!
  const img=ctx.createImageData(size,size),d=img.data
  const h=new Float32Array(size*size)
  for(let y=0;y<size;y++){
    const lift=y%64===0?-.14:y%64===1?.06:0
    const panelBand=Math.floor(y/64)
    for(let x=0;x<size;x++){
      const joint=x%128===0?-.08:0
      const gx=Math.floor(x/4),gy=Math.floor(y/4)
      const coarse=(hash(gx,gy,11)-.5)*.08
      const fine=(hash(x,y,17)-.5)*.07
      // Subtle vertical rain-streaking on weathered poured concrete.
      const streak=(hash(Math.floor(x/3),panelBand,23)-.5)*.055*(1-(y%64)/64)
      // Formwork tie-rod pockets along the middle of each lift.
      const tx=(x%64)-32,ty=(y%64)-32,tie=tx*tx+ty*ty<7?-.18:0
      const shade=Math.max(.55,Math.min(1,.86+coarse+fine+streak+lift+joint+tie))
      const v=Math.round(shade*255),k=(y*size+x)*4
      d[k]=v;d[k+1]=Math.round(v*.99);d[k+2]=Math.round(v*.96);d[k+3]=255
      h[y*size+x]=Math.max(0,Math.min(1,.5+coarse*.7+fine*.6+lift*1.8+joint*1.4+tie*2.2))
    }
  }
  ctx.putImageData(img,0,0)
  return {map:makeTexture(c,true),normalMap:normalFromHeight(h,size,2.2)}
}

function buildGraniteMaps(){
  const size=256,c=makeCanvas(size),ctx=c.getContext('2d')!
  const img=ctx.createImageData(size,size),d=img.data
  const h=new Float32Array(size*size)
  const rowH=32,colW=64
  for(let y=0;y<size;y++){
    const row=Math.floor(y/rowH),ry=y%rowH
    const shift=(row%2)*32
    for(let x=0;x<size;x++){
      const sx=(x+shift)%size,col=Math.floor(sx/colW),rx=sx%colW
      const mortar=ry<2||rx<2
      const blockTone=(hash(col,row,41)-.5)*.14
      const warm=(hash(col,row,47)-.5)*.045
      const speck=(hash(x,y,53)-.5)*.13
      const coarse=(hash(x>>2,y>>2,59)-.5)*.07
      const bevel=mortar?-.22:Math.min(1,(Math.min(rx-1,colW-rx,ry-1,rowH-ry))/4)*.06
      const base=mortar?.56:.80+blockTone+speck+coarse+bevel
      const k=(y*size+x)*4
      d[k]=Math.round(Math.max(0,Math.min(1,base+warm))*255)
      d[k+1]=Math.round(Math.max(0,Math.min(1,base))*255)
      d[k+2]=Math.round(Math.max(0,Math.min(1,base-warm*.6))*255)
      d[k+3]=255
      h[y*size+x]=mortar?.15:Math.max(0,Math.min(1,.68+speck*.8+coarse*.6+bevel*2.5))
    }
  }
  ctx.putImageData(img,0,0)
  return {map:makeTexture(c,true),normalMap:normalFromHeight(h,size,3.1)}
}

function buildSidewalkMaps(){
  const size=256,c=makeCanvas(size),ctx=c.getContext('2d')!
  const img=ctx.createImageData(size,size),d=img.data
  const h=new Float32Array(size*size)
  for(let y=0;y<size;y++){
    const groove=y%128<2?-.18:y%128===2?.04:0
    for(let x=0;x<size;x++){
      const broom=(hash(x,y>>1,71)-.5)*.06
      const grain=(hash(x,y,79)-.5)*.08
      const patch=(hash(x>>3,y>>3,83)-.5)*.07
      const v=Math.max(.5,Math.min(1,.85+broom+grain+patch+groove))
      const k=(y*size+x)*4
      d[k]=Math.round(v*255);d[k+1]=Math.round(v*252);d[k+2]=Math.round(v*245);d[k+3]=255
      h[y*size+x]=Math.max(0,Math.min(1,.55+broom*.7+grain*.7+groove*2.4))
    }
  }
  ctx.putImageData(img,0,0)
  return {map:makeTexture(c,true),normalMap:normalFromHeight(h,size,2.1)}
}

function buildSteelMaps(){
  const size=256,c=makeCanvas(size),ctx=c.getContext('2d')!
  const img=ctx.createImageData(size,size),d=img.data
  const h=new Float32Array(size*size)
  for(let y=0;y<size;y++){
    const seamY=y%64===0?-.11:0
    for(let x=0;x<size;x++){
      const seamX=x%128===0?-.11:0
      const rx=x%16,ry=y%64
      const rivet=(ry===5||ry===59)&&rx===8?.16:0
      const grain=(hash(x,y,97)-.5)*.05
      const rust=(hash(x>>3,y>>3,101)-.5)*.09
      const shade=Math.max(.55,Math.min(1,.88+grain+rust+seamX+seamY+rivet))
      const k=(y*size+x)*4
      d[k]=Math.round(shade*255);d[k+1]=Math.round(shade*251);d[k+2]=Math.round(shade*248);d[k+3]=255
      h[y*size+x]=Math.max(0,Math.min(1,.5+grain*.4+seamX*1.5+seamY*1.5+rivet*2.2))
    }
  }
  ctx.putImageData(img,0,0)
  return {map:makeTexture(c,true),normalMap:normalFromHeight(h,size,1.9)}
}

function buildBallastMaps(){
  const size=256,c=makeCanvas(size),ctx=c.getContext('2d')!
  const img=ctx.createImageData(size,size),d=img.data
  const h=new Float32Array(size*size)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const stone=hash(x>>1,y>>1,131)
    const grit=hash(x,y,137)
    const v=.34+stone*.34+grit*.14
    const warm=(hash(x>>2,y>>2,139)-.5)*.08
    const k=(y*size+x)*4
    d[k]=Math.round(Math.min(1,v+warm)*255)
    d[k+1]=Math.round(Math.min(1,v*.97)*255)
    d[k+2]=Math.round(Math.min(1,v*.91-warm*.5)*255)
    d[k+3]=255
    h[y*size+x]=Math.max(0,Math.min(1,stone*.75+grit*.25))
  }
  ctx.putImageData(img,0,0)
  return {map:makeTexture(c,true),normalMap:normalFromHeight(h,size,4.2)}
}

// Triplanar world-space mapping keeps weathering seamless across short chords
// and upright piers. Optional waterline darkening wets river piers near 14.5 m.
function applyWorldTriplanar(m:T.MeshStandardMaterial,scale:number,mixDiffuse:number,wetWaterline=false){
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>\nvarying float vBridgeY;`)
      .replace('#include <uv_vertex>',`
        #include <uv_vertex>
        #ifdef USE_INSTANCING
          vec3 pBr=(instanceMatrix*vec4(position,1.)).xyz;
          vec3 nBr=abs(normalize(mat3(instanceMatrix)*normal));
        #else
          vec3 pBr=(modelMatrix*vec4(position,1.)).xyz;
          vec3 nBr=abs(normalize(mat3(modelMatrix)*normal));
        #endif
        vBridgeY=pBr.y;
        vMapUv=(nBr.y>.59?pBr.xz:(nBr.x>.69?pBr.zy:pBr.xy))*${scale.toFixed(4)};
        #ifdef USE_NORMALMAP
          vNormalMapUv=vMapUv;
        #endif
      `)
    const waterClause=wetWaterline?`
      float splash=1.-smoothstep(14.3,17.2,vBridgeY);
      diffuseColor.rgb*=mix(1.,.54,splash);
    `:''
    const roughnessClause=wetWaterline?`
      float splashR=1.-smoothstep(14.3,16.8,vBridgeY);
      roughnessFactor*=mix(1.,.48,splashR);
    `:''
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>\nvarying float vBridgeY;`)
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        float lumaBr=dot(sampledDiffuseColor.rgb,vec3(.33,.45,.22));
        diffuseColor.rgb=mix(vColor.rgb*(.42+.72*lumaBr),diffuseColor.rgb*vColor.rgb*1.12,${mixDiffuse.toFixed(2)});
        ${waterClause}
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        ${roughnessClause}
      `)
  }
}

export interface BridgePalette{
  concrete:T.MeshStandardMaterial
  granite:T.MeshStandardMaterial
  asphalt:T.MeshStandardMaterial
  sidewalk:T.MeshStandardMaterial
  steel:T.MeshStandardMaterial
  galvanized:T.MeshStandardMaterial
  ballast:T.MeshStandardMaterial
  paint:T.MeshStandardMaterial
  beacon:T.MeshStandardMaterial
}

let cached:BridgePalette|undefined

export function bridgePalette():BridgePalette{
  if(cached)return cached
  const hasDom=typeof document!=='undefined'
  const concMaps=hasDom?buildConcreteMaps():{}
  const granMaps=hasDom?buildGraniteMaps():{}
  const walkMaps=hasDom?buildSidewalkMaps():{}
  const steelMaps=hasDom?buildSteelMaps():{}
  const ballMaps=hasDom?buildBallastMaps():{}

  const concrete=new T.MeshStandardMaterial({
    ...concMaps,roughness:.9,metalness:.03,normalScale:new T.Vector2(.44,.44),
  })
  const granite=new T.MeshStandardMaterial({
    ...granMaps,roughness:.88,metalness:.05,normalScale:new T.Vector2(.62,.62),
  })
  const road=new T.MeshStandardMaterial({
    map:texture(asphalt),normalMap:texture(asphaltN,false),
    normalScale:new T.Vector2(.38,.38),roughness:.89,metalness:.04,
  })
  const sidewalk=new T.MeshStandardMaterial({
    ...walkMaps,roughness:.92,metalness:.02,normalScale:new T.Vector2(.36,.36),
  })
  const steel=new T.MeshStandardMaterial({
    ...steelMaps,roughness:.58,metalness:.42,normalScale:new T.Vector2(.34,.34),
  })
  const galvanized=new T.MeshStandardMaterial({
    roughness:.36,metalness:.68,
  })
  const ballast=new T.MeshStandardMaterial({
    ...ballMaps,roughness:.97,metalness:.02,normalScale:new T.Vector2(.75,.75),
  })
  const paint=new T.MeshStandardMaterial({
    roughness:.84,metalness:.04,
  })
  const beacon=new T.MeshStandardMaterial({
    color:0xff2820,emissive:0xff2218,emissiveIntensity:3.2,roughness:.3,
  })

  applyWorldTriplanar(concrete,.16,0.52,true)
  applyWorldTriplanar(granite,.22,0.72,true)
  applyWorldTriplanar(road,.36,0.58,false)
  applyWorldTriplanar(sidewalk,.45,0.62,false)
  applyWorldTriplanar(steel,.24,0.45,false)
  applyWorldTriplanar(ballast,.42,0.78,false)

  cached={concrete,granite,asphalt:road,sidewalk,steel,galvanized,ballast,paint,beacon}
  return cached
}
