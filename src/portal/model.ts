import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import plaster from '../../assets/plaster_wall_diffuse.png'
import {device} from '../deviceProfile.ts'
import type {World} from '../geography.ts'
import {texture} from '../surface.ts'
import {gates} from './gates.ts'
import {base,board,facing,rings,spot} from './plan.ts'
import {funnelMaterial,screenMaterial} from './screen.ts'
import {water} from './water.ts'

// The shape and the ring section follow createPortal() in
// https://github.com/wzs/town-portals, © 2026 Paweł Wrzosek, MIT (LICENSE.txt).
// Everything solid is one mesh here, and the rings share it.

const outer=1.5,screen=.878,lift=.27+outer
type Corner=[r:number,z:number,round?:number]

/** A cross-section turned about the axis of the screen, with rounded corners. */
function ring(corners:Corner[],segments:number){
  const points:T.Vector2[]=[]
  corners.forEach(([r,z,round=0],i)=>{
    const here=new T.Vector2(r,z)
    if(!round||!i||i===corners.length-1){points.push(here);return}
    const side=(c:Corner)=>{
      const v=new T.Vector2(c[0],c[1]).sub(here)
      return v.setLength(Math.min(round,v.length()/2)).add(here)
    }
    points.push(...new T.QuadraticBezierCurve(side(corners[i-1]),here,side(corners[i+1])).getPoints(5))
  })
  return new T.LatheGeometry(points,segments).rotateX(Math.PI/2)
}

/** Wall texture by the main direction of each corner, and one colour. */
function dress(g:T.BufferGeometry,tint:number){
  const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,c=new T.Color(tint),color=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i))
    if(z>=x&&z>=y)uv.setXY(i,p.getX(i)/1.7,p.getY(i)/1.7)
    else if(x>=y)uv.setXY(i,p.getZ(i)/1.7,p.getY(i)/1.7)
    else uv.setXY(i,p.getX(i)/1.7,p.getZ(i)/1.7)
    c.toArray(color,i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(color,3))
  return g
}
const box=(w:number,h:number,d:number,x:number,y:number,z:number)=>new T.BoxGeometry(w,h,d).translate(x,y,z)

const plateSize={width:1.3,height:.17}
// Three rows in the top quarter of the sheet, two thirds of its width.
const plateRows=[1,1-1/12,1-2/12,1-3/12],plateWide=2/3
/** One sheet for the name plates and the board, so they are one draw. */
function print(){
  const scale=Math.min(1,device.textureSize/1024),canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024*scale
  const g=canvas.getContext('2d')!
  g.scale(scale,scale)
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle='#23282a';g.fillRect(0,0,1024,256)
  g.fillStyle='#f1ede2'
  gates.forEach(({name},i)=>{
    g.font='600 50px Arial, sans-serif'
    g.fillText(name.toUpperCase(),512*plateWide,(i+.5)*256/3+2,640)
  })
  // The board, lying on its side to fill the rest of the sheet.
  g.save()
  g.translate(0,1024);g.rotate(-Math.PI/2)
  const w=768
  g.fillStyle='#eceae1';g.fillRect(0,0,w,1024)
  g.strokeStyle='#1d3436'
  for(const [r,line] of [[58,12],[38,3]]){g.lineWidth=line;g.beginPath();g.arc(w/2,110,r,0,Math.PI*2);g.stroke()}
  g.fillStyle='#152322';g.font='700 70px Georgia, serif';g.fillText('Портали міст',w/2,250,w-80)
  g.fillStyle='#96301f';g.font='700 43px Georgia, serif'
  g.fillText('Запоріжжя',w/2,335,w-80);g.fillText(gates.map(t=>t.name).join(' · '),w/2,392,w-80)
  g.fillRect(w/2-80,436,160,5)
  g.fillStyle='#152322';g.font='600 42px Georgia, serif'
  ;['За кожним колом інше місто.','Його збудувала в браузері','інша людина.','','Підійдіть до кола','і зробіть крок.','Назад веде кнопка браузера.']
    .forEach((line,i)=>g.fillText(line,w/2,500+i*57,w-70))
  g.fillStyle='#96301f';g.fillRect(44,926,w-88,66)
  g.fillStyle='#fff4e4';g.font='700 34px Georgia, serif';g.fillText('Town Portals',w/2,961)
  g.restore()
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(8,device.anisotropy)
  return map
}

function sheet(w:number,h:number,corners:[u:number,v:number][]){
  const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv
  corners.forEach(([u,v],i)=>uv.setXY(i,u,v))
  return g
}

export function drawPortals(w:World,out:T.Group){
  // Curated views are compared with photographs of the real square.
  if(new URLSearchParams(location.search).has('reference'))return
  const segments=device.mobile?48:96
  const feet=[-11.9,-8.5,-5.2,-1.7,0,1.7,5.2].map(s=>w.ground(...spot(s,0))),top=Math.max(...feet),deep=top-Math.min(...feet)+.25
  const group=new T.Group(),[x,z]=spot(0,0)
  group.position.set(x,top,z);group.rotation.y=facing

  const concrete=0xb9b4aa,dim=0x8e8a83,steel=0x34383a
  const solid:T.BufferGeometry[]=[],light:T.BufferGeometry[]=[],signs:T.BufferGeometry[]=[]
  rings.forEach((s,i)=>{
    const put=(g:T.BufferGeometry,tint:number)=>solid.push(dress(g,tint).translate(s,0,0))
    const turn=(corners:Corner[])=>ring(corners,segments).translate(0,lift,0)
    put(turn([[.99,-.14],[outer,-.14,.05],[outer,.3,.09],[1.03,.3,.045],[.99,.22]]),concrete)
    put(turn([[.001,-.4],[.64,-.4],[.66,-.375],[.7,-.375],[.72,-.4],[outer-.16,-.4,.07],[outer-.05,-.34,.05],[outer-.05,-.13]]),dim)
    put(turn([[.875,.13],[.9,.15],[.875,.15],[.862,.13]]),steel)
    put(box(base.width-.16,.1+deep,base.depth-.16,0,.05-deep/2,0),steel)
    put(box(base.width,.17,base.depth,0,.215,0),concrete)
    put(box(1.9,.16,.72,0,.36,-.03),concrete)
    put(box(plateSize.width+.05,plateSize.height+.05,.03,0,.215,base.depth/2+.008),steel)
    put(box(plateSize.width+.05,plateSize.height+.05,.03,0,.215,-base.depth/2-.008),steel)
    const funnel=ring([[.99,.22],[.95,.19,.02],[.875,.14]],segments)
    light.push(funnel.translate(s,lift,0),box(base.width-.03,.028,base.depth-.03,s,.113,0))
    const [hi,lo]=[plateRows[i],plateRows[i+1]],plate=()=>sheet(plateSize.width,plateSize.height,[[0,hi],[plateWide,hi],[0,lo],[plateWide,lo]])
    signs.push(plate().translate(s,.215,base.depth/2+.026),plate().rotateY(Math.PI).translate(s,.215,-base.depth/2-.026))
  })
  // The board between the rings, printed on both sides.
  const {width,forward}=board,face={w:width-.12,h:(width-.12)*4/3},mid=.45+face.h/2
  for(const side of [-1,1])solid.push(dress(box(.07,2.1+deep,.1,side*(width/2-.01),1.05-deep/2,forward),steel))
  for(const y of [mid-face.h/2-.03,mid+face.h/2+.03])solid.push(dress(box(width,.06,.07,0,y,forward),steel))
  solid.push(dress(box(face.w,face.h,.03,0,mid,forward),steel))
  const upright=()=>sheet(face.w,face.h,[[0,0],[0,.75],[1,0],[1,.75]])
  signs.push(upright().translate(0,mid,forward+.018),upright().rotateY(Math.PI).translate(0,mid,forward-.018))

  const add=(name:string,parts:T.BufferGeometry[],m:T.Material,cast=false)=>{
    const mesh=new T.Mesh(mergeGeometries(parts)!,m)
    mesh.name=name;mesh.castShadow=cast;mesh.receiveShadow=true
    group.add(mesh)
    for(const g of parts)g.dispose()
    return mesh
  }
  const stone=new T.MeshStandardMaterial({map:texture(plaster),vertexColors:true,roughness:.82})
  add('portal-stone',solid,stone,true)
  const sheetMap=print()
  const paper=new T.MeshStandardMaterial({map:sheetMap,emissive:0xffffff,emissiveMap:sheetMap,emissiveIntensity:0,roughness:.6})
  add('portal-signs',signs,paper).onBeforeRender=()=>{paper.emissiveIntensity=.35*water.night.value}
  add('portal-light',light,funnelMaterial())
  rings.forEach((s,i)=>{
    const image=gates[i].image,map=image?texture(image):undefined
    if(map)map.anisotropy=Math.min(4,device.anisotropy)
    add('portal-screen',[new T.CircleGeometry(screen,segments).translate(s,lift,.132)],screenMaterial(map,i))
  })
  out.add(group)
}
