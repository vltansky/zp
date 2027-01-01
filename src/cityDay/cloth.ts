import * as T from 'three'
import straw from '../../assets/fair-thatch.webp'
import strawRelief from '../../assets/fair-thatch-n.webp'
import boards from '../../assets/wood_table_001_diff_1k.jpg'
import wall from '../../assets/grey_plaster_02.webp'
import {wind,windGust,windTime} from '../breeze.ts'
import {device} from '../deviceProfile.ts'
import {random} from '../geography.ts'
import {sharedTexture} from '../textureCache.ts'
import {uploadOnce} from '../uploadOnce.ts'

// Cloth, linen, thatch and boards of the fair.

/** Creases of polyester folded away for a year: a tiling relief. */
function creases(){
  const n=256,height=new Float32Array(n*n),r=random(4242)
  const wrap=(d:number)=>d-Math.round(d)
  for(let k=0;k<70;k++){
    const x=r(),y=r(),a=r()*Math.PI,long=.08+.3*r(),thin=.004+.012*r(),deep=(r()-.45)*thin*1.5,c=Math.cos(a),s=Math.sin(a)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const u=wrap(i/n-x),v=wrap(j/n-y),along=(u*c+v*s)/long,across=(v*c-u*s)/thin
      if(Math.abs(along)<1&&Math.abs(across)<3)height[j*n+i]+=deep*(1-along*along)*Math.exp(-across*across)
    }
  }
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  const g=canvas.getContext('2d')!,image=g.createImageData(n,n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const at=(a:number,b:number)=>height[((b+n)%n)*n+(a+n)%n],weave=((i+j)%2-.5)*.05
    const x=(at(i-1,j)-at(i+1,j))*n*.5+weave,y=(at(i,j-1)-at(i,j+1))*n*.5-weave,l=Math.hypot(x,y,1)
    image.data.set([127.5+127.5*x/l,127.5+127.5*y/l,127.5+127.5/l,255],(j*n+i)*4)
  }
  g.putImageData(image,0,0)
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(1.5,1.5);map.anisotropy=Math.min(4,device.anisotropy)
  return map
}
// Thin cloth lets the sun through: a tent glows from below in its own colour.
const glow=(strength:string)=>`#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
    reflectedLight.directDiffuse+=max(0.,dot(-geometryNormal,directionalLights[0].direction))*directionalLights[0].color*diffuseColor.rgb*diffuseColor.rgb*${strength};
  #endif`
function sheer(name:string,strength:string,flutter:boolean){
  const m=new T.MeshStandardMaterial({roughness:.82,side:T.DoubleSide})
  m.name=name
  m.customProgramCacheKey=()=>name
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',glow(strength))
    if(!flutter)return
    s.uniforms.windTime=windTime;s.uniforms.windGust=windGust
    // uv.y is one at the seam. The free edge swings with the wind.
    s.vertexShader='uniform float windTime,windGust;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
        float loose=(1.-uv.y)*(1.-uv.y),stretch=max(.2,length(instanceMatrix[2].xyz));
        float beat=windTime*3.1+dot(instanceMatrix[3].xz,vec2(.9,.7))+uv.x*length(instanceMatrix[0].xyz)*3.;
        transformed.z+=loose/stretch*(.012+.034*windGust)*(sin(beat)+.5*sin(beat*1.7+1.)+dot(normalize(instanceMatrix[2].xz),vec2(${wind[0]},${wind[1]})));
      #endif`)
  }
  return m
}
let made:ReturnType<typeof make>|undefined
function make(){
  const relief=creases(),cloth=sheer('Fair cloth','.17',false),valance=sheer('Fair valance','.17',true)
  cloth.normalMap=valance.normalMap=relief
  cloth.normalScale.setScalar(.8);valance.normalScale.setScalar(.6)
  const thatch=new T.MeshStandardMaterial({map:sharedTexture(straw,true,'#b9b2a4'),normalMap:sharedTexture(strawRelief,false,'#8080ff'),roughness:1})
  thatch.name='Fair thatch'
  const wood=new T.MeshStandardMaterial({map:sharedTexture(boards,true,'#8a6a48'),roughness:.72})
  wood.name='Fair boards'
  const plaster=new T.MeshStandardMaterial({map:sharedTexture(wall,true,'#aaa'),roughness:.96})
  plaster.name='Fair plaster'
  // The scan is a grey-brown render: lime wash makes it white.
  plaster.color.setRGB(2.75,3.3,4.5)
  const linen=new T.MeshStandardMaterial({map:embroidery(),normalMap:relief,roughness:.95,side:T.DoubleSide})
  linen.name='Fair linen'
  return {cloth,valance,thatch,wood,plaster,linen}
}
export const fabrics=()=>made??=make()

/** Rows of a shared sheet: red, blue and plain cloths, a towel, a painted
 * column of flowers. Crosses on a grid, as embroidery is. */
export const linens={red:0,blue:1,plain:2,wine:3}
function embroidery(){
  const c=document.createElement('canvas'),k=Math.min(1,device.textureSize/2048)
  c.width=1024*k;c.height=1024*k
  const g=c.getContext('2d')!
  g.scale(k,k)
  const cloth=['#f2efe6','#efece2','#e6dcc4','#8f1f26'],ink=[['#b3202a','#1d1a1c'],['#24509c','#b3202a'],['#a8895a','#a8895a'],['#f0e6d2','#e5b84a']]
  const rose=['..1...1..','.111.111.','1121.1211','.1122211.','...222...','.1122211.','1121.1211','.111.111.','..1...1..']
  for(let row=0;row<4;row++){
    const y=row*256
    g.fillStyle=cloth[row];g.fillRect(0,y,1024,256)
    const cross=(i:number,j:number,colour:string)=>{g.fillStyle=colour;g.fillRect(i*4,y+j*4,3.4,3.4)}
    if(row!==2)for(let x=0;x<256;x+=16){
      for(const [j,line] of rose.entries())for(const [i,v] of [...line].entries())if(v!=='.')cross(x+i+3,j+45,ink[row][Number(v)-1])
      for(let i=0;i<16;i++){cross(x+i,41-Math.abs(i%8-4)%5,ink[row][0]);cross(x+i,57+Math.abs(i%8-4)%5,ink[row][0])}
    }
    for(const j of row===2?[56,58]:[35,62])for(let i=0;i<256;i++)cross(i,j,ink[row][0])
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.anisotropy=Math.min(8,device.anisotropy)
  return map
}

/** Cloth over a unit table: top at y=1, hem near y=0, folds that open towards
 * the hem. `row` picks the embroidery. */
export function drape(row:number){
  const xyz:number[]=[],uv:number[]=[],index:number[]=[],top=1-row/4,v=(y:number)=>top-.25+.25*Math.max(.004,Math.min(.996,y))
  const grid=(a:number,b:number,at:(i:number,j:number)=>number[])=>{
    const base=xyz.length/3
    for(let j=0;j<=b;j++)for(let i=0;i<=a;i++){const [x,y,z,s,t]=at(i/a,j/b);xyz.push(x,y,z);uv.push(s,v(t))}
    for(let j=0;j<b;j++)for(let i=0;i<a;i++){const k=base+j*(a+1)+i;index.push(k,k+1,k+a+2,k,k+a+2,k+a+1)}
  }
  const fold=(x:number)=>.5+.3*Math.sin(x*23+row)+.2*Math.sin(x*41+1.3)
  for(const side of [1,-1])grid(40,5,(i,j)=>{const x=(i-.5)*side,y=1-j,f=fold(i+(side>0?0:.4))*.17*j**.8;return [x*(1+.03*j),y+.03*j*Math.sin(i*17),side*(.5+f),i*2.4,y]})
  for(const side of [1,-1])grid(10,5,(i,j)=>{const z=(.5-i)*side,y=1-j,f=fold(i*.3+.7)*.045*j**.8;return [side*(.5+f),y+.03*j*Math.sin(i*9),z*(1+.1*j),i*.6,y]})
  grid(2,2,(i,j)=>[i-.5,1,j-.5,i*2.4,1-.4*j])
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}

/** Unit peaked roof. The cloth sags between the ridge pole and the eaves and
 * hollows between the ridges. `faces` picks the slopes, for two colours. */
export function peak(faces:readonly number[],sag=1.5){
  const xyz:number[]=[],uv:number[]=[],index:number[]=[],rows=7,cols=8,corner=(i:number)=>[[-.5,.5],[.5,.5],[.5,-.5],[-.5,-.5]][i%4]
  for(const f of faces){
    const base=xyz.length/3,[a,b]=[corner(f),corner(f+1)]
    for(let k=0;k<=rows;k++)for(let i=0;i<=cols;i++){
      const t=k/rows,u=i/cols,r=1-t,x=(a[0]+(b[0]-a[0])*u)*r,z=(a[1]+(b[1]-a[1])*u)*r
      const hollow=Math.sin(Math.PI*u)*Math.sin(Math.PI*Math.min(1,t*1.15+.05))*.055
      // Pulled folds run from the peak to the corners.
      const pull=.006*Math.sin(u*31+f*2)*t*(1-t)*4
      xyz.push(x,t**sag-hollow+pull,z);uv.push((u-.5)*r+f*.37,t*.8)
    }
    for(let k=0;k<rows;k++)for(let i=0;i<cols;i++){const p=base+k*(cols+1)+i;index.push(p,p+1,p+cols+2);if(k<rows-1)index.push(p,p+cols+2,p+cols+1)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
/** Hanging edge of a roof, one unit wide, y from 0 at the seam to -1. */
const hanging=(arcs:number)=>{
  const g=new T.PlaneGeometry(1,1,Math.max(8,arcs*4),3).translate(0,-.5,0),p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),x=p.getX(i)
    p.setY(i,y*(1-.16*(1-Math.abs(Math.cos(x*Math.PI*arcs)))*-y));p.setZ(i,.012*Math.sin(x*29)*-y)
  }
  g.computeVertexNormals()
  return g
}
export const fringe=hanging(6)
/** The same edge on one strip of a striped awning. */
export const scallop=hanging(1)
/** Back wall of a tent: hung from the eave, loose at the ground. */
export const curtain=(()=>{
  const g=new T.PlaneGeometry(1,1,22,4),p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){const x=p.getX(i),low=.5-p.getY(i);p.setZ(i,(.035*Math.sin(x*19)+.02*Math.sin(x*43+1))*(.25+low))}
  g.computeVertexNormals()
  return g
})()
/** A willow rod woven between stakes: one unit long, swinging along z. */
export const withe=(()=>{
  const n=64,round=5,xyz:number[]=[],index:number[]=[]
  for(let i=0;i<=n;i++)for(let k=0;k<round;k++){
    const a=k/round*Math.PI*2,x=i/n-.5
    xyz.push(x,.5*Math.cos(a)*(.8+.2*Math.sin(i*1.7))+.35*Math.sin(x*23),.6*Math.sin(a)+Math.sin(i/n*Math.PI*8))
    if(i<n){const p=i*round+k,q=i*round+(k+1)%round;index.push(p,q,p+round,q,q+round,p+round)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(xyz.length/3*2),2))
  g.setIndex(index);g.computeVertexNormals()
  return g
})()
/** A box whose grain follows its longest side: uv.x runs along x. */
export const plank=(()=>{
  const g=new T.BoxGeometry(),uv=g.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*.16+.1,uv.getX(i)*.9)
  return g
})()
/** Roof slab whose straws run down the slope; z is down. */
export const layer=(()=>{
  const g=new T.BoxGeometry(),uv=g.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*6,uv.getY(i)*.55)
  return g
})()
