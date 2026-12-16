import type {Wall} from './wallShade.ts'
import {shaded,type WallMaps} from './wallMaps.ts'
import {paintedSteel} from './porchPaint.ts'
import {leafMaterial} from './climbers.ts'
import {marks,finish,weathering} from './rendering.ts'
import grey from '../assets/grey_plaster_02.webp'
import * as T from 'three'
import type { Point } from './types.ts'
import ivy from '../assets/hedge_diffuse.png'
import brick from '../assets/brick_wall_diffuse.png'
import plaster from '../assets/plaster_wall_diffuse.png'
import {masonryMaterial} from './facadeMaterials.ts'

export function hash(seed: number) {
  let k = Math.imul(seed ^ seed >>> 16, 0x7feb352d)
  k = Math.imul(k ^ k >>> 15, 0x846ca68b)
  return ((k ^ k >>> 16) >>> 0) / 4294967296
}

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
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=8
  return finish(map)
}

const CELL=256
export const glassMaterial = new T.MeshStandardMaterial({vertexColors:true,roughness:.226,metalness:.153,envMapIntensity:.65,emissive:0xffb564,emissiveIntensity:0})
const signLight={value:0}
export function setWindowLight(day:number){
  signLight.value=Math.pow(1-day,1.5)*.68
  glassMaterial.emissiveIntensity=Math.pow(1-day,1.7)*1.5
}
function atlas() {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=CELL*4
  const c=canvas.getContext('2d')!
  const fill=(x:number,y:number,w:number,h:number,col:string|CanvasGradient)=>{
    c.fillStyle=col
    c.fillRect(x,y,w,h)
  }
  for(let i=0;i<16;i++){
    c.save()
    c.translate(i%4*CELL,(i>>2)*CELL)
    c.beginPath(); c.rect(0,0,CELL,CELL); c.clip()
    fill(0,0,256,256,'#322c29')
    const frame=['#eee9db','#e6e0d8','#bab4a5','#b9b1a2','#918678','#dbd8cd'][i%6]
    if(i===15){
      fill(6,5,244,246,'#eeeae3')
      fill(14,15,226,226,'#18385b')
      c.fillStyle='white'
      c.textAlign='center'
      c.font='bold 180px Arial';c.fillText('6',128,191)
    } else if (i===14) {
      fill(2,2,252,252,'#e5e1d8')
      fill(10,9,236,237,'#b2b4b0')
      for(let r=113;r>8;r-=3) {
        c.beginPath(); c.arc(128,128,r,0,Math.PI*2)
        c.strokeStyle=r%2?'#e7e6df':'#353732'; c.lineWidth=2;c.stroke()
      }
      for(let a=0;a<6;a++){
        c.translate(128,128); c.rotate(Math.PI/3);c.translate(-128,-128)
        fill(126,15,3,110,'#e4e3da')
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
      fill(7,5,242,247,frame)
      fill(16,15,224,225,'#463e39')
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
        fill(x-2,y-1,w+4,h+3,'#493e34'); fill(x,y,w,h,frame)
      }
      bar(i%3===1?92:124,14,8,229)
      if(i%3===1) bar(159,14,7,229)
      if(i%3!==2) bar(14,68,228,7)
      const shade=c.createLinearGradient(0,5,0,57)
      shade.addColorStop(0,'rgba(12,13,18,.63)')
      shade.addColorStop(1,'rgba(12,13,18,0)')
      fill(0,4,256,53,shade)
    }
    c.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  const lights=document.createElement('canvas')
  lights.width=lights.height=1024
  const ctx=lights.getContext('2d')!
  // Keep alpha zero outside the individual lights. Reflection coverage
  // and the five illuminated interiors then share one filtered texture.
  const occupied=new Set([2,4,6,9,11])
  for(let idx=0;idx<12;idx++){
    ctx.save()
    ctx.translate((idx%4)*CELL,(idx>>2)*CELL)
    ctx.fillStyle='black'
    ctx.fillRect(20,19,216,217)
    if(occupied.has(idx)){
      const g=ctx.createRadialGradient(138,52,18,134,123,177)
      g.addColorStop(0,'#ffebc2')
      g.addColorStop(1,'#926748')
      ctx.fillStyle=g
      ctx.globalAlpha=.42+hash(idx)*.57
      ctx.fillRect(20,19,216,217)
    }
    ctx.clearRect(idx%3===1?90:122,14,12,229)
    if(idx%3===1)ctx.clearRect(157,14,11,229)
    if(idx%3!==2)ctx.clearRect(14,67,228,11)
    ctx.restore()
  }
  glassMaterial.map=map
  glassMaterial.emissiveMap=new T.CanvasTexture(lights)
  glassMaterial.emissiveMap.colorSpace=T.SRGBColorSpace
  return glassMaterial
}

function vineMaterial(){
  const map=new T.TextureLoader().load(ivy)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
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
  return new T.MeshStandardMaterial({map,alphaMap:new T.CanvasTexture(mask),vertexColors:true,alphaTest:.48,side:T.DoubleSide,roughness:.94})
}
const glyphs='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZАБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯЁЭЫЪ.-/!&+,ʼ’"«»№—–|”‥\''
const rows=4+Math.ceil(glyphs.length/16)
function signAtlas(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=rows*128
  const ctx=canvas.getContext('2d')!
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
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  // A repeat above U=1 designates lit fascia letters. Civic signage and
  // house plates in the original interval stay unlit in the same draw.
  map.wrapS=T.RepeatWrapping
  const material=new T.MeshStandardMaterial({map,alphaTest:.42,roughness:.72,vertexColors:true})
  material.onBeforeCompile=s=>{
    s.uniforms.signLight=signLight
    s.fragmentShader='uniform float signLight;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=step(1.0001,vMapUv.x)*signLight*diffuseColor.rgb;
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
  constructor(readonly material:T.Material) {}
  vertex(x:number,y:number,z:number,c:number,u:number,v:number,shade=1){
    const rgb=linear(c)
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
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    const uv=maps?.coordinates.get(this)
    let material=this.material
    if(uv&&maps&&material instanceof T.MeshStandardMaterial){
      g.setAttribute('uv1',new T.BufferAttribute(uv,2))
      material=shaded(material,maps.texture)
    }
    const m=new T.Mesh(g,material)
    m.castShadow=cast
    m.receiveShadow=true
    group.add(m)
  }
}

// Material lifetime spans tiles. Only geometry is owned by the streamer's tile cache.
let palette: {steel:T.Material;leaves:T.Material;rain:T.Material;tags:T.Material;basement:T.Material;plaster:T.Material;brick:T.Material;paint:T.Material;glass:T.Material;sign:T.Material;ivy:T.Material} | undefined
export function batches() {
  palette??={steel:paintedSteel(),leaves:leafMaterial(),rain:weathering(),tags:marks(),basement:masonryMaterial(grey,'stone'),plaster:masonryMaterial(plaster,'plaster'),brick:masonryMaterial(brick,'brick'),paint:weathered(),glass:atlas(),sign:signAtlas(),ivy:vineMaterial()}
  return {steel:new Batch(palette.steel),leaves:new Batch(palette.leaves),rain:new Batch(palette.rain),tags:new Batch(palette.tags),basement:new Batch(palette.basement),plain:new Batch(plain),stucco:new Batch(palette.plaster),brick:new Batch(palette.brick),
    paint:new Batch(palette.paint),glass:new Batch(palette.glass),sign:new Batch(palette.sign),ivy:new Batch(palette.ivy)}
}
export type Batches=ReturnType<typeof batches>
export type Vertex=[number,number,number]
export class Face {
  wall?:Wall
  x:number;z:number;u:number;v:number;length:number
  constructor(a:Point,b:Point, readonly batches:Batches){
    this.x=a[0];this.z=a[1]
    const dx=b[0]-a[0],dz=b[1]-a[1]
    this.length=Math.hypot(dx,dz)
    this.u=dx/this.length;this.v=dz/this.length
  }
  vertex(buf:Batch,p:Vertex,c:number,u:number,v:number,shade=1){
    const [a,y,d]=p
    if(this.wall&&d>=-.03&&d<.1){
      const b=this.batches
      if(buf===b.paint||buf===b.stucco||buf===b.brick||buf===b.basement)this.wall.vertex(buf,a,y,buf.positions.length)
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
  pane(x:number,y:number,w:number,h:number,d:number,idx:number,col=0xffffff){
    const buf=this.batches.glass
    const a=(idx%4+.01)/4,b=1-((idx>>2)+.99)/4,s=.245
    this.vertex(buf,[x-w/2,y,d],col,a,b)
    this.vertex(buf,[x+w/2,y,d],col,a+s,b)
    this.vertex(buf,[x+w/2,y+h,d],col,a+s,b+s)
    this.vertex(buf,[x-w/2,y+h,d],col,a,b+s)
    buf.quad()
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
  sign(x:number,y:number,w:number,h:number,d:number,idx:number){
    const buf=this.batches.sign
    const v=1-(idx+1)/rows
    this.vertex(buf,[x-w/2,y,d],0xffffff,0,v)
    this.vertex(buf,[x+w/2,y,d],0xffffff,1,v)
    this.vertex(buf,[x+w/2,y+h,d],0xffffff,1,v+1/rows)
    this.vertex(buf,[x-w/2,y+h,d],0xffffff,0,v+1/rows)
    buf.quad()
  }
  box(x:number,y:number,w:number,h:number,d:number,thickness:number,col:number,back=false) {
    this.wall?.box(x,y,w,h,d,thickness)
    const l=x-w/2,r=x+w/2,t=y+h,k=d-thickness
    this.panel(x,y,w,h,d,col)
    this.poly([r,y,d],[r,y,k],[r,t,k],[r,t,d],col,.82)
    this.poly([l,y,k],[l,y,d],[l,t,d],[l,t,k],col,.82)
    this.poly([l,t,d],[r,t,d],[r,t,k],[l,t,k],col)
    this.poly([l,y,k],[r,y,k],[r,y,d],[l,y,d],col,.52)
    if(back)this.poly([r,y,k],[l,y,k],[l,t,k],[r,t,k],col)
  }
}
