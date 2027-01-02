import {noteSlab} from './doorsteps.ts'
import {doorways,type Doorway} from './doorways.ts'
import {fronts,type Bay} from './damageFronts.ts'
import {flagCloth} from './flagCloth.ts'
import {finish as complete} from './startupWork.ts'
import {type DistantWindows,occupied,skyline,windowGlow} from './distantWindows.ts'
import {chainRows,chainAtlas} from './chains.ts'
import {roomSeconds} from './streetSpill.ts'
import {hoursShader,shopHour} from './shopHours.ts'
import {plaqueStep} from './shopPrints.ts'
import {Sheets} from './cladding.ts'
import type {Bond} from './bond.ts'
import {bandRows,districtHeaders,digits} from './plateAtlas.ts'
import {lightWall} from './porchShader.ts'
import {lightBody} from './bounceLight.ts'
import type {PorchLamp} from './porchLights.ts'
import {RoomCodes} from './roomCodes.ts'
import type {Wall} from './wallShade.ts'
import {shaded,type WallMaps} from './wallMaps.ts'
import {device} from './deviceProfile.ts'
import {paintedSteel} from './porchPaint.ts'
import {leafMaterial} from './climbers.ts'
import {marks,finish,weathering} from './rendering.ts'
import {timberMap} from './timberMap.ts'
import grey from '../assets/grey_plaster_02.webp'
import * as T from 'three'
import {floats,vertexNormals} from './meshArrays.ts'
import type { Point } from './types.ts'
import ivy from '../assets/hedge_diffuse.png'
import brick from '../assets/brick_courses.webp'
import plaster from '../assets/plaster_wall_diffuse.png'
import {clonedTexture} from './textureCache.ts'
import {masonryMaterial} from './facadeMaterials.ts'

import {hash} from './buildingStyle.ts'
import {syncMaterialVariants} from './materialVariant.ts'
import {uploadOnce} from './uploadOnce.ts'
export {hash} from './buildingStyle.ts'

// Combine differently sized layers of periodic noise to avoid visible seams across bays.
function weathered() {
  const canvas = document.createElement('canvas')
  const size = canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(size,size)
  const amplitude = [1,1,.8,.69,.48,.37,.27,.22]
  function noise(x: number,y: number,s: number) {
    const u=x*s/size, v=y*s/size, i=u|0,j=v|0, a=u-i,b=v-j
    const at=(i:number,j:number)=>hash(i%s*537+j%s+s*5421)
    return ((1-a)*at(i,j)+a*at(i+1,j))*(1-b)+((1-a)*at(i,j+1)+a*at(i+1,j+1))*b
  }
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    let sum=0
    for(let j=0;j<8;j++) sum+=amplitude[j]*(noise(x,y,2 << j)-.5)
    const idx=(x+y*size)*4, n=hash(idx), chip=Math.max(0,Math.min(1,(sum-.47+n*.19)*3.7))
    const v=225 + 24*sum + 36*(n-.5) - 45*chip
    pixels.data[idx]=v
    pixels.data[idx+1]=v*.965 + chip*45
    pixels.data[idx+2]=v*.96 + chip*77
    pixels.data[idx+3]=255
  }
  ctx.putImageData(pixels,0,0)
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=Math.min(8,device.anisotropy)
  return finish(map)
}

const CELL=256
// Two casements, two with a small vent pane, or three for a wide living room.
// src/balcony.ts and stairLight sample the clear glass between these bars.
function sashBars(i:number):[number,number,number,number][]{
  if(i%3===1)return [[84,14,21,229],[151,14,21,229]]
  return i%3===0?[[116,14,24,229],[14,80,102,15]]:[[116,14,24,229]]
}
export const glassMaterial = new T.MeshStandardMaterial({vertexColors:true,roughness:.226,metalness:.153,envMapIntensity:.65,emissive:0xffb564,emissiveIntensity:0})
const signLight={value:0}
export function setWindowLight(day:number){
  signLight.value=Math.pow(1-day,1.5)*.68
  windowGlow.value=glassMaterial.emissiveIntensity=Math.pow(1-day,1.7)*1.5
  syncMaterialVariants(glassMaterial)
}
function atlas() {
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/(CELL*4))
  canvas.width=canvas.height=Math.round(CELL*4*scale)
  const c=canvas.getContext('2d')!
  if(scale<1)c.scale(canvas.width/(CELL*4),canvas.height/(CELL*4))
  const fill=(x:number,y:number,w:number,h:number,col:string|CanvasGradient)=>{
    c.fillStyle=col
    c.fillRect(x,y,w,h)
  }
  for(let i=0;i<16;i++){
    c.save()
    c.translate(i%4*CELL,(i>>2)*CELL)
    c.beginPath(); c.rect(0,0,CELL,CELL); c.clip()
    fill(0,0,256,256,'#322c29')
    if(i===15){
      fill(6,5,244,246,'#eeeae3')
      fill(14,15,226,226,'#18385b')
      c.fillStyle='white'
      c.textAlign='center'
      c.font='bold 180px Arial';c.fillText('6',128,191)
    } else if (i===14) {
      fill(2,2,252,252,'#e5e1d8')
      // Bake the rotor and wire guard into the existing utility cell.
      // Thin alternating rings alone collapse into a pale disc in the mipmaps.
      c.translate(128,128)
      const disc=(r:number,tone:string)=>{
        c.fillStyle=tone;c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.fill()
      }
      disc(115,'#8d9394')
      disc(110,'#434d55')
      for(let a=0;a<3;a++){
        c.rotate(2*Math.PI/3)
        c.beginPath();c.moveTo(-14,4);c.bezierCurveTo(-73,-71,-6,-117,43,-90)
        c.quadraticCurveTo(92,-68,17,-7);c.closePath();c.fillStyle='#768186';c.fill()
      }
      disc(26,'#2b3334')
      c.strokeStyle='#d6ddde';c.lineWidth=2.2
      for(let r=30;r<=110;r+=10){
        c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke()
      }
      for(let a=0;a<6;a++){
        c.rotate(Math.PI/3);fill(-2,-112,4,86,'#b2bbbc')
      }
    } else if(i>=12) {
      const tone=i===12?'#415d5b':'#5b4035'
      fill(7,5,242,250,tone)
      for(const x of [19,133]) for(const y of [17,128]){
        fill(x,y,103,99,'#2b2e2a');fill(x+3,y+3,97,94,tone)
      }
      fill(98,97,21,52,'#363633');fill(102,103,8,39,'#b5af94')
      fill(26,37,54,20,'#f3ead7')
    } else {
      // Frame and sash together show about ten centimetres on a real window,
      // two of them meet in the middle. Thin bars read as a drawn grid.
      const sash=['#edebe4','#e6e3da','#e9e7df','#dfdcd2'][i%4]
      fill(7,5,242,247,sash)
      fill(12,10,232,1.5,'#b9b5aa');fill(12,10,1.5,236,'#b9b5aa')
      fill(19,17,218,221,'#2b2927')
      const g=c.createLinearGradient(0,15,0,235)
      const tone=['#86adc4','#84949c','#4d7088','#bac8d4','#5d7789','#b8b7ae'][i%6]
      g.addColorStop(0,tone); g.addColorStop(.57,['#668294','#4e6571','#3f5868','#778696'][i%4]); g.addColorStop(1,['#303b37','#1d2e31','#4b4743'][i%3])
      fill(20,19,216,217,g)
      for(let j=0;j<140;j++){
        const x=hash(i*451+j)*220+19, y=hash(i*814+j)*151+85
        if(y < 174 - Math.cos(x*.024+i)*65) continue
        c.fillStyle='rgba(22,30,25,.15)'
        c.beginPath()
        c.ellipse(x,y,1+hash(j)*4,1+hash(j*3)*6,hash(j*11)*Math.PI,0,2*Math.PI)
        c.fill()
      }
      // Irregular reflected branches replace the straight horizon across each pane.
      for(let j=0;j<365;j++){
        const x=hash(j*43+i)*218+19,y=hash(j*991+i)*157+76
        const edge=Math.sin(.033*x+i)*42+Math.cos(.1*x)*13+149
        if(y<edge)continue
        c.fillStyle=j%3?'rgba(27,37,15,.24)':'rgba(92,98,42,.15)'
        c.beginPath();c.ellipse(x,y,2+hash(i*17+j)*7,hash(261+j)*5+2,hash(j)*4,0,Math.PI*2);c.fill()
      }
      if(i%4!==2) {
        const w=25+hash(i)*57
        for (let x=20;x<236;x+=2){
          if(x>20+w&&x<236-w*.6) continue
          fill(x,20,2,213,'rgba(237,226,207,'+(.095+.15*Math.sin(x*.4)+hash(x)*.16)+')')
        }
      }
      if(i%5===1) for(let y=20;y<(i===1?126:76);y+=4) fill(20,y,216,3,'#929392')
      if(i===3||i===7||i===9) {
        const refl=c.createLinearGradient(0,55,182,177)
        refl.addColorStop(0,'rgba(210,229,248,.15)')
        refl.addColorStop(.55,'rgba(231,240,247,.28)')
        refl.addColorStop(1,'rgba(180,218,248,0)')
        fill(20,19,216,217,refl)
      }
      const bar=(x:number,y:number,w:number,h:number)=>{
        fill(x-2,y-1,w+4,h+3,'#2b2927'); fill(x,y,w,h,sash)
        if(h>w)fill(x+w/2-1,y,2,h,'#8d897f')
      }
      for(const [x,y,w,h] of sashBars(i))bar(x,y,w,h)
      const shade=c.createLinearGradient(0,5,0,57)
      shade.addColorStop(0,'rgba(12,13,18,.63)')
      shade.addColorStop(1,'rgba(12,13,18,0)')
      fill(0,4,256,53,shade)
    }
    c.restore()
  }
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(8,device.anisotropy)
  const lights=document.createElement('canvas')
  lights.width=lights.height=Math.round(1024*scale)
  const ctx=lights.getContext('2d')!
  if(scale<1)ctx.scale(lights.width/1024,lights.height/1024)
  // Keep alpha zero outside the individual lights. Reflection coverage
  // and the five illuminated interiors then share one filtered texture.
  for(let idx=0;idx<12;idx++){
    ctx.save()
    ctx.translate((idx%4)*CELL,(idx>>2)*CELL)
    ctx.fillStyle='black'
    ctx.fillRect(22,20,212,215)
    if(occupied.has(idx)){
      const g=ctx.createRadialGradient(138,52,18,134,123,177)
      g.addColorStop(0,'#ffebc2')
      g.addColorStop(1,'#926748')
      ctx.fillStyle=g
      ctx.globalAlpha=.42+hash(idx)*.57
      ctx.fillRect(22,20,212,215)
    }
    for(const [x,y,w,h] of sashBars(idx))ctx.clearRect(x-2,y-1,w+4,h+2)
    ctx.restore()
  }
  glassMaterial.map=map
  glassMaterial.emissiveMap=uploadOnce(new T.CanvasTexture(lights))
  glassMaterial.emissiveMap.colorSpace=T.SRGBColorSpace
  return glassMaterial
}

function vineMaterial(){
  const map=clonedTexture(ivy,true)
  // The source is an opaque hedge swatch. Taper the silhouette with overlapping leaf clusters.
  const mask=document.createElement('canvas')
  mask.width=mask.height=256
  const ctx=mask.getContext('2d')!
  ctx.fillStyle='#000'
  ctx.fillRect(0,0,256,256)
  ctx.fillStyle='#fff'
  for(let i=0;i<109;i++){
    const a=hash(514+i)*Math.PI*2,r=Math.sqrt(hash(813+i))*97
    ctx.save()
    ctx.translate(128+Math.sin(a)*r,128+Math.cos(a)*r)
    ctx.rotate(hash(614+i)*Math.PI)
    ctx.beginPath()
    ctx.moveTo(0,-23)
    ctx.bezierCurveTo(-23,-8,-15,14,0,22)
    ctx.bezierCurveTo(14,10,25,-6,0,-23)
    ctx.fill();ctx.restore()
  }
  map.repeat.set(.34,.34)
  return new T.MeshStandardMaterial({map,alphaMap:uploadOnce(new T.CanvasTexture(mask)),vertexColors:true,alphaTest:.48,side:T.DoubleSide,roughness:.94})
}
const glyphs='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZАБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯЁЭЫЪ.-/!&+,ʼ’"«»№—–|”‥\''
const rows=4+chainRows+bandRows+Math.ceil(glyphs.length/16)
function* signAtlas(){
  const canvas=document.createElement('canvas')
  const w=1024,h=rows*128,scale=Math.min(1,device.textureSize/Math.max(w,h))
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale))
  const ctx=canvas.getContext('2d')!
  if(scale<1)ctx.scale(canvas.width/w,canvas.height/h)
  ctx.fillStyle='#096293'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  for(const [i,label] of ['ОРТ АЛЕФ','ЗІЕІТ','ВОКЗАЛ','ЗАПОРІЖЖЯ І'].entries()){
    ctx.font='bold 119px Arial'
    ctx.save();ctx.translate(512,128*i+68);ctx.scale(940/ctx.measureText(label).width,1);ctx.fillText(label,0,0);ctx.restore()
  }
  ctx.fillStyle='white'
  ctx.font='bold 92px Arial'
  for(const [i,c] of [...glyphs].entries()){
    ctx.fillText(c,32+(i%16)*64,128*(4+(i>>4))+67,59)
  }
  // Reserve a white patch in the unused end of the last glyph row.
  // Light strips use the lit sign pass without allocating another material.
  ctx.fillRect(976,(rows-bandRows-chainRows)*128-96,32,64)
  yield* chainAtlas(ctx,(rows-bandRows)*128)
  yield
  districtHeaders(ctx,(rows-bandRows)*128)
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(4,device.anisotropy)
  // A repeat above U=1 designates lit fascia letters. Civic signage and
  // house plates in the original interval stay unlit in the same draw.
  map.wrapS=T.RepeatWrapping
  const material=new T.MeshStandardMaterial({map,alphaTest:.42,roughness:.72,vertexColors:true})
  material.customProgramCacheKey=()=>'facade-sign'
  material.onBeforeCompile=s=>{
    s.uniforms.signLight=signLight
    s.uniforms.shopHour=shopHour
    s.uniforms.roomSeconds=roomSeconds
    // Repeats from 2 are door signs that turn over at closing time, from 32
    // neon tubes and from 48 lightboxes (src/shopTrim.ts).
    s.fragmentShader='uniform float signLight,roomSeconds;\n'+hoursShader+s.fragmentShader.replace('#include <map_fragment>',`
      float band=floor(vMapUv.x);
      float trading=band<2.?1.:shopLit(band<32.?band-2.:band<48.?band-32.:band-48.);
      vec2 printUv=vMapUv;
      if(band>=2.&&band<32.)printUv.y-=(1.-trading)*${(plaqueStep/(128*rows)).toFixed(8)};
      diffuseColor*=texture2D(map,printUv);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      // A failing ballast occasionally dips on a lit strip. The colour
      // stays constant across a sign, unlike the scrolling texture UV.
      if(band>=32.&&trading>.5&&signLight>.05){
        float seed=fract(band*.361+dot(vColor.rgb,vec3(2.71,7.19,3.18)));
        float pulse=abs(mod(roomSeconds+seed*59.,59.)-29.);
        if(seed>.68)trading*=.82+.18*smoothstep(.02,.17,pulse);
      }
      totalEmissiveRadiance+=(band<2.?step(1.0001,vMapUv.x):band<32.?.4*trading:band<48.?2.4*trading:.9*trading)*signLight*diffuseColor.rgb;
    `)
  }
  return material
}
const plain = new T.MeshStandardMaterial({vertexColors:true,roughness:.81})
const colors = new Map<number,T.Color>()
function linear(color:number){
  let c=colors.get(color)
  if(!c){ c=new T.Color(color);colors.set(color,c) }
  return c
}
class Batch {
  positions: number[]=[]
  colors: number[]=[]
  uvs: number[]=[]
  indices: number[]=[]
  porches:PorchLamp[]=[]
  residential=false
  rooms?:RoomCodes
  windows?:DistantWindows
  bond?:Bond
  constructor(readonly material:T.Material,readonly sheets?:Sheets) {
    if(material===glassMaterial)this.rooms=new RoomCodes()
  }
  private tint=NaN
  private rgb=new T.Color()
  vertex(x:number,y:number,z:number,c:number,u:number,v:number,shade=1){
    // Neighbouring vertices nearly always share a colour.
    if(c!==this.tint){this.tint=c;this.rgb=linear(c)}
    const {rgb}=this
    this.positions.push(x,y,z)
    this.colors.push(shade*rgb.r,shade*rgb.g,shade*rgb.b)
    this.uvs.push(u,v)
  }
  quad(){
    const n=this.positions.length/3-4
    this.indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  add(group:T.Group,cast:boolean,maps?:WallMaps){
    if(!this.positions.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(floats(this.positions),3))
    g.setAttribute('color',new T.BufferAttribute(floats(this.colors),3))
    g.setAttribute('uv',new T.BufferAttribute(floats(this.uvs),2))
    if(this.sheets)g.setAttribute('sheetProfile',new T.BufferAttribute(this.sheets.pack(this.positions.length/3),3))
    if(this.rooms)g.setAttribute('aperture',new T.BufferAttribute(this.rooms.pack(this.positions.length/3),3))
    g.setIndex(this.indices)
    vertexNormals(g)
    if(this.rooms){
      // Every glass bay shares one attribute format, including worker pages.
      // Signed normalized shorts halve the upload with < 0.000016 error per axis.
      const src=g.attributes.normal.array,packed=new Int16Array(src.length)
      for(let i=0;i<src.length;i++)packed[i]=Math.round(src[i]*32767)
      g.setAttribute('normal',new T.BufferAttribute(packed,3,true))
    }
    const uv=maps?.coordinates.get(this)
    let material=this.material
    if(uv&&maps&&material instanceof T.MeshStandardMaterial){
      g.setAttribute('uv1',new T.BufferAttribute(uv,2))
      if(this.bond)g.setAttribute('bond',new T.BufferAttribute(this.bond.pack(this.positions.length/3),4))
      material=shaded(material,maps.texture,!!this.bond)
    }
    if(this.windows&&material instanceof T.MeshStandardMaterial){
      g.setAttribute('windows',new T.BufferAttribute(this.windows.pack(this.positions.length/3),4))
      material=skyline(material)
    }
    const m=new T.Mesh(g,material)
    m.castShadow=cast
    m.receiveShadow=true
    group.add(m)
  }
}

// The worker only tags the geometry. Load the shared wood scan on the
// rendering thread once, when the material palette is created.
function stainedWood(){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.46})
  material.map=timberMap()
  material.customProgramCacheKey=()=>'facade-timber'
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 grain=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb*=clamp(.43+grain.r*7.8+grain.g*4.,.4,1.68);`)
  }
  return material
}
// Material lifetime spans tiles. Only geometry is owned by the streamer's tile cache.
// A small repeated weave, mipmapped to keep the threads from flickering
// when a whole curtain is only a few pixels across.
function wovenLinen(){
  const data=new Uint8Array(64*64*4)
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const i=4*(64*y+x)
    const crossing=(x>>2 ^ y>>2)&1
    const thread=[.73,.92,1,.89][(crossing?x:y)%4]
    const value=255*thread*(.96+.04*Math.cos(x*3+y*5))
    data.set([value,value,value,x%4||y%4?243:142],i)
  }
  const map=new T.DataTexture(data,64,64)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  const fabric=new T.MeshStandardMaterial({map,roughness:.94,vertexColors:true,
    side:T.DoubleSide,transparent:true,opacity:.94,depthWrite:false})
  fabric.forceSinglePass=true
  return fabric
}

let palette: {linen:T.Material;timber:T.MeshStandardMaterial;steel:T.Material;leaves:T.Material;rain:T.Material;tags:T.Material;basement:T.Material;plaster:T.Material;brick:T.Material;paint:T.Material;glass:T.Material;sign:T.Material;ivy:T.Material;flag:T.Material} | undefined
export function* preparePalette(){
  // Worker batches need distinct material identities for vertex layouts,
  // but only the renderer can create the shared canvas and image textures.
  if(!palette&&typeof document==='undefined'){
    const slot=()=>new T.MeshStandardMaterial()
    palette={linen:slot(),timber:slot(),steel:slot(),leaves:slot(),rain:slot(),tags:slot(),basement:slot(),plaster:slot(),
      brick:slot(),paint:slot(),glass:glassMaterial,sign:slot(),ivy:slot(),flag:slot()}
    plain.name='plain'
    for(const [key,m] of Object.entries(palette))m.name=key==='plaster'?'stucco':key
  }
  if(!palette){
    const timber=stainedWood(),steel=paintedSteel(),leaves=leafMaterial()
    yield
    const rain=yield* weathering()
    yield
    const tags=marks(),basement=masonryMaterial(grey,'stone'),stucco=masonryMaterial(plaster,'plaster'),red=masonryMaterial(brick,'brick')
    yield
    const paint=weathered(),glass=atlas()
    yield
    const sign=yield* signAtlas()
    yield
    palette={linen:wovenLinen(),timber,steel,leaves,rain,tags,basement,plaster:stucco,brick:red,paint,glass,sign,ivy:vineMaterial(),flag:flagCloth}
    lightWall(plain,true)
    lightBody(timber,'wall')
    for(const material of [palette.steel,palette.basement,palette.plaster,palette.brick,palette.paint,palette.sign]){
      if(material instanceof T.MeshStandardMaterial)lightWall(material)
    }
  }
  return palette
}

export function batches(bays?:Bay[],doors?:Doorway[]){
  const materials=palette??complete(preparePalette())
  const page={linen:new Batch(materials.linen),timber:new Batch(materials.timber),steel:new Batch(materials.steel,new Sheets()),leaves:new Batch(materials.leaves),rain:new Batch(materials.rain),tags:new Batch(materials.tags),basement:new Batch(materials.basement),plain:new Batch(plain),stucco:new Batch(materials.plaster),brick:new Batch(materials.brick),
    paint:new Batch(materials.paint),glass:new Batch(materials.glass),sign:new Batch(materials.sign),ivy:new Batch(materials.ivy),flag:new Batch(materials.flag)}
  if(bays)fronts.set(page,bays)
  if(doors)doorways.set(page,doors)
  return page
}
export type Batches=ReturnType<typeof batches>
export type Vertex=[number,number,number]
// Subtle ground-level dirt/splash darkening over 0..0.9 m above local grade.
// Clamped below grade so buried foundation vertices match the ground contact line.
function groundSplashShade(up:number){
  if(up>=.9)return 1
  const t=Math.max(0,up)/.9
  return .86+.14*t*t*(3-2*t)
}

// Subtle cavity darkening directly beneath a roof overhang or cornice (0..0.6 m below eave).
function eaveCavityShade(belowEave:number){
  if(belowEave<0||belowEave>=.6)return 1
  const t=belowEave/.6
  return .92+.08*t*t*(3-2*t)
}

// Depth factor for baked wall-crease darkening on projecting boxes (cornices,
// overhangs, balconies, window jambs/sills/lintels). Zero for thin flat strips.
function boxCavity(thickness:number){
  return Math.min(1,Math.max(0,thickness-.05)/.35)
}

export class Face {
  wall?:Wall
  gradeBase?:number
  gradeEnd?:number
  eave?:number
  x:number;z:number;u:number;v:number;length:number
  constructor(a:Point,b:Point, readonly batches:Batches){
    this.x=a[0];this.z=a[1]
    const dx=b[0]-a[0],dz=b[1]-a[1]
    this.length=Math.hypot(dx,dz)
    this.u=dx/this.length;this.v=dz/this.length
  }
  setGrade(base:number,end:number,eave?:number){
    this.gradeBase=base;this.gradeEnd=end;this.eave=eave
  }
  vertex(buf:Batch,p:Vertex,c:number,u:number,v:number,shade=1){
    const [a,y,d]=p
    const b=this.batches
    const masonry=buf===b.paint||buf===b.stucco||buf===b.brick||buf===b.basement
    if(this.wall&&d>=-.03&&d<.1&&masonry)this.wall.vertex(buf,a,y,buf.positions.length)
    if(masonry){
      const base=this.wall?this.wall.base:this.gradeBase
      const end=this.wall?this.wall.end:this.gradeEnd
      if(base!==undefined&&end!==undefined){
        const t=this.length>0?Math.max(0,Math.min(1,a/this.length)):0
        shade*=groundSplashShade(y-(base+(end-base)*t))
      }
      const top=this.wall?this.wall.top:this.eave
      if(top!==undefined)shade*=eaveCavityShade(top-y)
    }
    buf.vertex(this.x+a*this.u-d*this.v,y,this.z+a*this.v+d*this.u,c,u,v,shade)
  }
  poly(a:Vertex,b:Vertex,c:Vertex,d:Vertex,col:number,shade=1){
    const buf=this.batches.plain
    this.vertex(buf,a,col,0,0,shade);this.vertex(buf,b,col,0,0,shade)
    this.vertex(buf,c,col,0,0,shade);this.vertex(buf,d,col,0,0,shade)
    buf.quad()
  }
  panel(x:number,y:number,w:number,h:number,d:number,col:number,buf=this.batches.plain,scale=3,shade=1){
    const l=x-w/2,r=x+w/2,top=y+h
    this.vertex(buf,[l,y,d],col,l/scale,y/scale,shade)
    this.vertex(buf,[r,y,d],col,r/scale,y/scale,shade)
    this.vertex(buf,[r,top,d],col,r/scale,top/scale)
    this.vertex(buf,[l,top,d],col,l/scale,top/scale)
    buf.quad()
  }
  pane(x:number,y:number,w:number,h:number,d:number,idx:number,col=0xffffff,bare=false){
    const buf=this.batches.glass
    const a=(idx%4+.01)/4,b=1-((idx>>2)+.99)/4,s=.245
    this.vertex(buf,[x-w/2,y,d],col,a,b)
    this.vertex(buf,[x+w/2,y,d],col,a+s,b)
    this.vertex(buf,[x+w/2,y+h,d],col,a+s,b+s)
    this.vertex(buf,[x-w/2,y+h,d],col,a,b+s)
    buf.quad()
    // Housing marks its real windows below. Whatever else it glazes is a
    // stair, a door or a balcony and gets no curtains.
    buf.rooms?.sash(buf.positions.length/3,idx,w,h,this.x+x*this.u,y,this.z+x*this.v,bare||buf.residential)
  }
  // Doors, galleries and glazing around manually modelled balconies also
  // use the window atlas. Only an explicit room opening may add depth.
  roomWindow(x:number,y:number,w:number,h:number,d:number,idx:number,col=0xffffff,inset=false){
    this.pane(x,y,w,h,d,idx,col)
    const buf=this.batches.glass
    if(buf.residential)buf.rooms?.pane(buf.positions.length/3,idx,w,h,this.x+x*this.u,y,this.z+x*this.v,inset)
  }
  patina(x:number,y:number,w:number,h:number,d:number,index:number){
    const buf=this.batches.rain,b=1-(index+1)/4
    this.vertex(buf,[x-w/2,y,d],0xffffff,0,b+.001)
    this.vertex(buf,[x+w/2,y,d],0xffffff,1,b+.001)
    this.vertex(buf,[x+w/2,y+h,d],0xffffff,1,b+.249)
    this.vertex(buf,[x-w/2,y+h,d],0xffffff,0,b+.249)
    buf.quad()
  }
  tag(x:number,y:number,w:number,h:number,d:number,index:number){
    const buf=this.batches.tags,b=1-(index+1)/3
    this.vertex(buf,[x-w/2,y,d],0xffffff,0,b)
    this.vertex(buf,[x+w/2,y,d],0xffffff,1,b)
    this.vertex(buf,[x+w/2,y+h,d],0xffffff,1,b+1/3)
    this.vertex(buf,[x-w/2,y+h,d],0xffffff,0,b+1/3)
    buf.quad()
  }
  text(str:string,x:number,y:number,h:number,d:number,tint=0xffffff,lit=false){
    const buf=this.batches.sign,t=str.toUpperCase(),w=h*.56
    for(let j=0;j<t.length;j++){
      const i=glyphs.indexOf(t[j])
      if(i<0)continue
      const u=(lit?1:0)+(i%16+.014)/16,v=1-(5+(i>>4))/rows
      const a=x+w*(j-t.length/2)
      this.vertex(buf,[a,y,d],tint,u,v)
      this.vertex(buf,[a+w,y,d],tint,u+.0605,v)
      this.vertex(buf,[a+w,y+h,d],tint,u+.0605,v+1/rows)
      this.vertex(buf,[a,y+h,d],tint,u,v+1/rows)
      buf.quad()
    }
  }
  lightStrip(x:number,y:number,w:number,h:number,d:number,tint:number,band=1){
    const buf=this.batches.sign,u=band+992/1024,v=(bandRows+chainRows+.5)/rows
    this.vertex(buf,[x-w/2,y,d],tint,u,v)
    this.vertex(buf,[x+w/2,y,d],tint,u,v)
    this.vertex(buf,[x+w/2,y+h,d],tint,u,v)
    this.vertex(buf,[x-w/2,y+h,d],tint,u,v)
    buf.quad()
  }
  // An arbitrary lit quad, like lightStrip, for curved glazing lit at night.
  glow(a:Vertex,b:Vertex,c:Vertex,d:Vertex,tint:number){
    const buf=this.batches.sign,u=1+992/1024,v=(bandRows+chainRows+.5)/rows
    for(const p of [a,b,c,d])this.vertex(buf,p,tint,u,v)
    buf.quad()
  }
  imprint(x:number,y:number,w:number,h:number,d:number,l:number,t:number,du:number,dv:number,topDepth=d){
    const buf=this.batches.sign,u=l/1024,v=(bandRows-t/128)/rows
    this.vertex(buf,[x-w/2,y,d],0xffffff,u,v-dv/(128*rows))
    this.vertex(buf,[x+w/2,y,d],0xffffff,u+du/1024,v-dv/(128*rows))
    this.vertex(buf,[x+w/2,y+h,topDepth],0xffffff,u+du/1024,v)
    this.vertex(buf,[x-w/2,y+h,topDepth],0xffffff,u,v)
    buf.quad()
  }
  enamel(n:string,x:number,y:number,w:number,h:number,style:number,panelWidth:number,band:number){
    const width=w/n.length
    // Keep the number and margins in one plane. A separate raised glyph
    // would cast a rectangular shadow around every printed digit.
    const gap=(panelWidth-w)/2,margin=(band-h)/2
    const blank=(u:number,v:number,l:number,t:number)=>this.imprint(u,v,l,t,.067,390,448+style*192+102,48,79)
    blank(x,y-margin,panelWidth,margin)
    blank(x,y+h,panelWidth,margin)
    for(const s of [-1,1])blank(x+s*(w+gap)/2,y,gap,h)
    for(let j=0;j<n.length;j++){
      const i=digits.indexOf(n[j])
      if(i<0)continue
      this.imprint(x+width*(j+.5-n.length/2),y,width,h,.067,(i%12)*64+3,
        448+style*192+(i>=12?96:0)+5,58,86)
    }
  }
  sign(x:number,y:number,w:number,h:number,d:number,idx:number){
    const buf=this.batches.sign
    const v=1-(idx+1)/rows
    this.vertex(buf,[x-w/2,y,d],0xffffff,0,v)
    this.vertex(buf,[x+w/2,y,d],0xffffff,1,v)
    this.vertex(buf,[x+w/2,y+h,d],0xffffff,1,v+1/rows)
    this.vertex(buf,[x-w/2,y+h,d],0xffffff,0,v+1/rows)
    buf.quad()
  }
  private quadShade(a:Vertex,b:Vertex,c:Vertex,d:Vertex,col:number,sa:number,sb:number,sc:number,sd:number){
    const buf=this.batches.plain
    this.vertex(buf,a,col,0,0,sa);this.vertex(buf,b,col,0,0,sb)
    this.vertex(buf,c,col,0,0,sc);this.vertex(buf,d,col,0,0,sd)
    buf.quad()
  }
  box(x:number,y:number,w:number,h:number,d:number,thickness:number,col:number,back=false) {
    this.wall?.box(x,y,w,h,d,thickness)
    noteSlab(this,x,y+h,w,d,thickness)
    const l=x-w/2,r=x+w/2,t=y+h,k=d-thickness
    // Deep projections (overhangs, cornices, balconies, window jambs/lintels)
    // darken subtly toward the wall-contact crease without adding triangles.
    const cavity=boxCavity(thickness)
    const sideIn=.82-.14*cavity,sideOut=.82+.02*cavity
    const soffitIn=.52-.12*cavity,soffitOut=.52+.04*cavity
    const topIn=1-.08*cavity
    this.panel(x,y,w,h,d,col)
    this.quadShade([r,y,d],[r,y,k],[r,t,k],[r,t,d],col,sideOut,sideIn,sideIn,sideOut)
    this.quadShade([l,y,k],[l,y,d],[l,t,d],[l,t,k],col,sideIn,sideOut,sideOut,sideIn)
    this.quadShade([l,t,d],[r,t,d],[r,t,k],[l,t,k],col,1,1,topIn,topIn)
    this.quadShade([l,y,k],[r,y,k],[r,y,d],[l,y,d],col,soffitIn,soffitIn,soffitOut,soffitOut)
    if(back)this.poly([r,y,k],[l,y,k],[l,t,k],[r,t,k],col)
  }
}
