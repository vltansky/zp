import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {uploadOnce} from '../uploadOnce.ts'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import type {Point} from '../types.ts'
import {along,gate,gauge,laid,mouths,moundLength,outbound,plinth,platform,railTop,type Path} from './plan.ts'
import {paint,steamModel} from './model.ts'

const rail=0x7a6a5e,sleeper=0x5b4a3c,concrete=0xb9b4a8,brick=0x8a4c3a,iron=0x1f2224
const grass=new T.MeshStandardMaterial({color:0x5d6a3a,roughness:1,side:T.DoubleSide})
const stones=new T.MeshStandardMaterial({color:0x6a6357,roughness:1})
const hollow=new T.MeshBasicMaterial({color:0x050506,side:T.DoubleSide})
const yawAt=(p:Path,s:number)=>{const [a,b]=along(p,s-.8),[c,d]=along(p,s+.8);return Math.atan2(-(d-b),c-a)}

function track(w:World,s:Site,p:Path,from:number,to:number,out:T.Group){
  s.at(0,0,0)
  const y=([x,z]:Point)=>w.height(x,z),n=Math.max(1,Math.ceil((to-from)/7)),step=(to-from)/n
  const side=(d:number,k:number):Point=>{const [x,z]=along(p,d),t=yawAt(p,d);return [x+Math.sin(t)*k,z+Math.cos(t)*k]}
  const verts:number[]=[],index:number[]=[]
  for(let i=0;i<=n;i++){
    const d=from+i*step,h=y(along(p,d))
    for(const [k,up] of [[-1.35,-.06],[-.85,.1],[.85,.1],[1.35,-.06]]){const [x,z]=side(d,k);verts.push(x,h+up,z)}
    if(!i)continue
    for(const k of [-gauge/2,gauge/2]){
      const a=side(d-step,k),b=side(d,k),g=y(along(p,d-step))
      s.bar(a[0],g+railTop-.05,a[1],b[0],h+railTop-.05,b[1],.075,rail)
    }
    for(let k=0;k<3;k++){const o=(i-1)*4+k;index.push(o,o+1,o+4,o+1,o+5,o+4)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(index);g.computeVertexNormals()
  if(g.attributes.normal.getY(1)<0){for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]];g.setIndex(index);g.computeVertexNormals()}
  const bed=new T.Mesh(g,stones)
  bed.receiveShadow=true;out.add(bed)
}
function sleepers(w:World,s:Site,p:Path,from:number,to:number){
  for(let d=from+.3;d<to;d+=.72){
    const [x,z]=along(p,d)
    s.put(x,w.height(x,z)+.15,z,.2,.13,1.45,sleeper,undefined,undefined,yawAt(p,d))
  }
}
export function railTracks(w:World,s:Site,out:T.Group){
  for(const [p,from,to] of laid)track(w,s,p,from,to,out)
  // The buffer stop at the street end.
  const [x,z]=along(outbound,.4)
  s.at(x,w.height(x,z),z,yawAt(outbound,.4))
  for(const k of [-.45,.45]){s.put(0,.7,k,.16,1.4,.16,rail);s.bar(.9,.1,k,0,1.1,k,.12,rail)}
  s.put(-.12,1,0,.22,.34,1.7,0xb3321f)
}
export function railSleepers(w:World,s:Site){
  s.range=150;s.shadows=false
  s.at(0,0,0)
  for(const [p,from,to] of laid)sleepers(w,s,p,from,Math.min(to,p===outbound?p.starts[17]:to))
}

function lettering(text:string,width:number,height:number,size:number,ink:string,draw?:(g:CanvasRenderingContext2D,w:number,h:number)=>void){
  const k=Math.min(1,device.textureSize/2048),c=document.createElement('canvas')
  c.width=Math.round(width*k);c.height=Math.round(height*k)
  const g=c.getContext('2d')!
  g.scale(k,k);g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font=`bold ${size}px Arial,sans-serif`
  if(draw)draw(g,width,height)
  else g.fillText(text,width/2,height/2,width*.94)
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,device.anisotropy)
  return new T.MeshStandardMaterial({map,roughness:.8})
}

/** Brick pillars under a pale blue arch, forged leaves swung inside. */
export function railGate(w:World,s:Site,out:T.Group){
  const {p:[x,z],along:[u,v],width}=gate,y=w.height(x,z),half=width/2,yaw=Math.atan2(-v,u)
  s.at(x,y,z,yaw)
  for(const k of [-1,1]){
    s.put(k*(half+.4),1.75,0,.8,3.5,.8,brick);s.put(k*(half+.4),3.54,0,.92,.1,.92,concrete)
    // One forged leaf on each side, open into the park.
    for(let i=0;i<=9;i++)s.put(k*half,1.15,.35+i*.27,.03,2.1+Math.sin(i/9*Math.PI)*.35,.03,iron)
    for(const h of [.12,.72,2.1])s.put(k*half,h,1.55,.05,.05,2.5,iron)
    s.put(k*half,.42,1.55,.02,.5,2.2,iron)
  }
  // Local -z looks at the street.
  const rise=1.55,outer=half+.8,band=.95,steps=24,arch=(t:number,r:number):Point=>{const a=(t-.5)*2;return [a*outer,rise*(1-a*a)+r]}
  const face:number[]=[],uv:number[]=[],index:number[]=[],edge:number[]=[],rim:number[]=[]
  for(let i=0;i<=steps;i++){
    const t=i/steps,[a,lo]=arch(t,0),[,hi]=arch(t,band)
    face.push(a,3.55+lo,-.18,a,3.55+hi,-.18,a,3.55+lo,.18,a,3.55+hi,.18)
    uv.push(1-t,0,1-t,1,t,0,t,1)
    for(const h of [lo,hi])edge.push(a,3.55+h,-.18,a,3.55+h,.18)
    if(!i)continue
    const o=(i-1)*4
    index.push(o,o+1,o+4,o+1,o+5,o+4,o+2,o+6,o+3,o+3,o+6,o+7)
    rim.push(o,o+4,o+1,o+1,o+4,o+5,o+2,o+3,o+6,o+3,o+7,o+6)
  }
  const board=new T.BufferGeometry()
  board.setAttribute('position',new T.Float32BufferAttribute(face,3));board.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  board.setIndex(index);board.computeVertexNormals()
  const sign=lettering('',2048,300,136,'#2857b0',(g,W,H)=>{
    g.fillStyle='#b7c6d4';g.fillRect(0,0,W,H)
    g.fillStyle='#24509f'
    const words=[...'ДИТЯЧА'],rest=[...'ЗАЛІЗНИЦЯ']
    const spread=(letters:string[],from:number,to:number)=>{
      const size=letters.map(c=>g.measureText(c).width),gap=(to-from-size.reduce((a,b)=>a+b,0))/(letters.length-1)
      let x=from
      letters.forEach((c,i)=>{g.fillText(c,x+size[i]/2,H*.52);x+=size[i]+gap})
    }
    spread(words,70,790);spread(rest,1200,1980)
    g.font='bold 58px Arial,sans-serif';g.fillText('ЗАПОРІЗЬКА',W/2-30,40)
    // A winged wheel, drawn afresh, stands for the railway emblem.
    g.strokeStyle='#24509f';g.lineWidth=16;g.beginPath();g.arc(W/2-30,185,56,0,7);g.stroke()
    for(const k of [-1,1])for(let i=0;i<3;i++){g.beginPath();g.moveTo(W/2-30+k*66,160+i*26);g.lineTo(W/2-30+k*(190-i*34),146+i*26);g.stroke()}
    g.beginPath();g.arc(W/2-30,185,16,0,7);g.fill()
  })
  sign.side=T.DoubleSide
  const group=new T.Group()
  group.position.set(x,y,z);group.rotation.y=yaw
  group.add(new T.Mesh(board,sign))
  const lip=new T.BufferGeometry()
  lip.setAttribute('position',new T.Float32BufferAttribute(edge,3));lip.setIndex(rim);lip.computeVertexNormals()
  group.add(new T.Mesh(lip,new T.MeshStandardMaterial({color:0xaebccb,roughness:.85,side:T.DoubleSide})))
  group.children.forEach(o=>o.castShadow=true)
  out.add(group)
}

export function steamEngine(w:World,s:Site,out:T.Group){
  const [x,z]=plinth.p,y=w.height(x,z)
  s.at(x,y,z,plinth.yaw)
  s.put(-.9,.25,0,11.4,.5,2.8,concrete);s.put(-.9,.53,0,10.8,.1,2.4,0x77716a)
  for(const k of [-gauge/2,gauge/2])s.put(-.9,.62,k,10.6,.12,.07,rail)
  const mesh=new T.Mesh(steamModel(),paint)
  mesh.position.set(x,y+.68,z);mesh.rotation.y=plinth.yaw;mesh.castShadow=mesh.receiveShadow=true
  out.add(mesh)
  s.at(0,0,0)
}

/** Slabs between the rails and the station, its name board and lamps. */
export function railStation(w:World,s:Site,out:T.Group){
  const {from,to,inner,outer}=platform,n=Math.round((to-from)/3)
  for(let i=0;i<n;i++){
    const d=from+(i+.5)*(to-from)/n,[x,z]=along(outbound,d),t=yawAt(outbound,d)
    s.at(x,w.height(x,z),z,t)
    // The station stands on local +z.
    for(const k of [0,1]){
      const mid=inner+(outer-inner)*(k+.5)/2
      s.put(0,.06,mid,(to-from)/n-.05,.24,(outer-inner)/2-.05,(i*7+k*3)%5?0xaaa69b:0x9d998f)
    }
    s.put(0,.19,inner+.12,(to-from)/n,.02,.12,0xd9d6cc)
  }
  const board=lettering('ЖОВТНЕВА',1024,192,120,'#f4f4ee',(g,W,H)=>{g.fillStyle='#2360a8';g.fillRect(0,0,W,H);g.strokeStyle='#f4f4ee';g.lineWidth=8;g.strokeRect(12,12,W-24,H-24);g.fillStyle='#f4f4ee';g.fillText('ЖОВТНЕВА',W/2,H/2+4)})
  const plate=new T.PlaneGeometry(3.6,.68)
  for(const d of [78,124]){
    const [x,z]=along(outbound,d),t=yawAt(outbound,d),y=w.height(x,z)
    s.at(x,y,z,t)
    for(const k of [-1.5,1.5])s.put(k,1.5,outer-.35,.07,3,.07,0x6d7378)
    s.put(0,2.62,outer-.35,3.7,.76,.05,0x2360a8)
    const m=new T.Mesh(plate,board)
    m.position.set(x+Math.sin(t)*(outer-.39),y+2.62,z+Math.cos(t)*(outer-.39));m.rotation.y=t+Math.PI
    out.add(m)
  }
  for(const d of [70,101,132]){
    const [x,z]=along(outbound,d)
    s.at(x,w.height(x,z),z,yawAt(outbound,d))
    s.put(0,.5,5.4,1.9,.07,.5,0x3f77a6);s.put(0,.8,5.66,1.9,.4,.06,0x3f77a6)
    for(const k of [-.8,.8])s.put(k,.3,5.4,.08,.42,.42,iron)
  }
  s.at(0,0,0)
}

/** Concrete mouths in a grassed mound. The tunnel itself is never seen. */
export function railPortals(w:World,s:Site,out:T.Group){
  for(const [i,m] of mouths.entries()){
    const [x,z]=along(outbound,m),yaw=yawAt(outbound,m)+(i?Math.PI:0),y=w.height(x,z)
    s.at(x,y,z,yaw)
    // Local +x leads into the mound.
    for(const q of [-1,1]){s.put(0,1.9,q*2.55,.7,4.2,1.7,concrete);s.put(.4,1,q*4.4,.5,2.6,2.2,concrete)}
    s.put(0,4.5,0,.7,1,6.8,concrete);s.put(-.06,5.05,0,.9,.16,7.1,0xa9a498)
    for(const q of [-1,1])s.bar(0,2.9,q*1.7,0,4.05,q*.7,.5,concrete)
    const inside=new T.Mesh(new T.BoxGeometry(14,4,3.5),hollow)
    const hold=new T.Group()
    hold.position.set(x,y,z);hold.rotation.y=yaw
    inside.position.set(7.3,2.05,0)
    // Only its walls and far end show through the mouth.
    inside.geometry.deleteAttribute('uv')
    const rows=9,cols=12,v:number[]=[],index:number[]=[],[cx,cz]=[Math.cos(yaw),-Math.sin(yaw)]
    for(let r=0;r<=rows;r++){
      const t=r/rows,d=.1+t*moundLength,h=5.1*Math.sqrt(Math.max(0,1-t*t*.98))*(1-.25*t),half=6.2-1.6*t
      for(let c=0;c<=cols;c++){
        const a=(c/cols*2-1),px=d,pz=a*half*1.35,up=h*Math.pow(Math.max(0,Math.cos(a*Math.PI/2)),.62)
        const gx=x+cx*px+Math.sin(yaw)*pz,gz=z+cz*px+Math.cos(yaw)*pz
        v.push(px,w.height(gx,gz)-y+up-.25+.16*Math.sin(gx*1.3+gz*.9)*(up>.5?1:0),pz)
        if(r&&c){const o=r*(cols+1)+c;index.push(o,o-1,o-cols-1,o-1,o-cols-2,o-cols-1)}
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(index);g.computeVertexNormals()
    if(g.attributes.normal.getY(cols/2)<0){for(let q=0;q<index.length;q+=3)[index[q],index[q+1]]=[index[q+1],index[q]];g.setIndex(index);g.computeVertexNormals()}
    const mound=new T.Mesh(g,grass)
    mound.castShadow=mound.receiveShadow=true
    hold.add(inside,mound)
    out.add(hold)
  }
  s.at(0,0,0)
}
