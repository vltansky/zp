import * as T from 'three'
import type {RegisterLandmark,Site} from './landmarks.ts'
import type {World} from './geography.ts'
import {genericMonuments,formOf,footprint,ring,type GenericMonument} from './genericMonumentPlan.ts'
import {head} from './monuments.ts'

// Shared low-poly parts; every colour is an instance tint on the site material.
const drum=new T.CylinderGeometry(.5,.5,1,14)
const wheel=new T.CylinderGeometry(.5,.5,1,12)
const ball=new T.SphereGeometry(.5,10,8)
const sleeve=new T.CylinderGeometry(.42,.57,1,10)
const shaft=new T.CylinderGeometry(.22,.5,1,4,1,false,Math.PI/4)
const rough=new T.DodecahedronGeometry(.55)
const granite=0x6e5f5b,grey=0x7b7873,black=0x2c2a2c,bronze=0x5b4a37,concrete=0xa29d93,paving=0x8c8780
const khaki=0x4d5a3b,silver=0xaeb3b6,coal=0x262626,red=0x8c2b22
const turn=(x:number,y:number,z:number)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z))
const across=turn(0,0,Math.PI/2),along=turn(Math.PI/2,0,0)

interface Plate {m:T.Matrix4;w:number;h:number;text:string}
// Plaque centre, size and backward lean on the front (+z) face.
type Face=[x:number,y:number,z:number,w:number,h:number,tilt?:number]

// Draws a part offset within the current site frame.
function shifted(s:Site,x:number,z:number,draw:()=>void){
  const local=s.local
  s.local=local.clone().multiply(new T.Matrix4().makeTranslation(x,0,z))
  draw()
  s.local=local
}

function figure(s:Site,y:number,k:number,c:number,pose?:'mace'|'cross'){
  for(const d of [-1,1]){
    s.put(d*.12*k,y+.05*k,.07*k,.15*k,.1*k,.3*k,c)
    s.bar(d*.12*k,y,0,d*.13*k,y+.62*k,0,.17*k,c)
  }
  s.put(0,y+.86*k,0,.6*k,.92*k,.44*k,c,sleeve)
  s.put(0,y+1.48*k,0,.52*k,.62*k,.34*k,c,ball)
  s.put(0,y+1.69*k,0,.56*k,.24*k,.32*k,c,ball)
  head(s,0,y+2.02*k,.02*k,.38*k,c)
  const hand=(d:number,x:number,hy:number,z:number)=>{
    s.bar(d*.27*k,y+1.66*k,0,x*k,hy*k,z*k,.13*k,c)
    s.put(x*k,hy*k,z*k,.1*k,.11*k,.1*k,c,ball)
  }
  hand(-1,-.33,y/k+1.1,.08)
  if(pose==='mace'){
    hand(1,.42,y/k+2.25,.16)
    s.bar(.42*k,y+1.98*k,.16*k,.44*k,y+2.62*k,.2*k,.05*k,c)
    s.put(.44*k,y+2.66*k,.2*k,.13*k,.15*k,.13*k,c,ball)
  }else if(pose==='cross'){
    hand(1,.36,y/k+1.45,.2)
    s.bar(.36*k,y+.02*k,.2*k,.36*k,y+2.55*k,.2*k,.05*k,c)
    s.put(.36*k,y+2.25*k,.2*k,.36*k,.05*k,.05*k,c)
  }else hand(1,.3,y/k+1.15,.14)
}

function vehicle(s:Site,form:string,small:boolean):Face{
  if(form==='gun'){
    s.put(0,.25,0,2.4,.5,6.2,concrete)
    for(const d of [-1,1]){
      s.put(d*.95,1.25,.4,1.5,.24,1.5,coal,wheel,undefined,0,across)
      s.bar(d*.3,1.05,.2,d*.85,.62,-2.8,.18,khaki)
    }
    s.put(0,1.3,.4,1.5,.4,1.3,khaki)
    s.put(0,1.85,.75,1.6,.9,.06,khaki)
    s.bar(0,1.75,-.6,0,2.55,3.4,.2,khaki)
    s.bar(0,1.62,-.4,0,1.95,1.4,.36,khaki)
    s.put(0,2.6,3.55,.32,.3,.5,khaki)
    return [0,.25,3.105,1.1,.36]
  }
  if(form==='tank'){
    s.put(0,.8,0,3.4,1.6,7.4,granite)
    s.put(0,1.64,0,7.5,.08,3.5,black)
    for(const d of [-1,1]){
      s.put(d*1.25,2.1,0,.5,.85,5.9,khaki)
      for(let i=0;i<5;i++)s.put(d*1.27,2,-2.2+i*1.1,.74,.52,.74,coal,wheel,undefined,0,across)
    }
    s.put(0,2.4,-.2,2.1,.75,5.2,khaki)
    s.put(0,2.3,2.75,2.1,.55,.8,khaki,undefined,undefined,0,turn(-.9,0,0))
    s.put(0,3.1,.4,1.9,.7,2.3,khaki,ball)
    s.bar(0,3.15,1.2,0,3.2,5.6,.16,khaki)
    return [0,.85,3.705,1.5,.5]
  }
  if(form==='turret'){
    s.put(0,.5,0,2.4,1,2.4,concrete)
    s.put(0,1.3,0,1.8,.65,2,khaki,ball)
    s.put(0,1.38,0,1.7,.4,1.8,khaki)
    s.bar(0,1.4,.6,0,1.45,3,.13,khaki)
    return [0,.5,1.205,1.1,.4]
  }
  if(form==='jet'){
    s.put(0,1.4,0,1.2,2.8,1.2,concrete)
    s.put(0,3.35,0,1.05,10.2,1.15,silver,sleeve,undefined,0,along)
    s.put(0,3.4,4.6,.8,.8,1.2,silver,ball)
    s.put(0,3.8,2.7,.7,.45,1.5,0x5f7c8c,ball)
    s.put(0,3.1,.3,10.2,.12,1.7,silver)
    s.put(0,3.6,-4.6,3.4,.1,.9,silver)
    s.put(0,4.3,-4.75,.1,1.6,1.1,silver)
    return [0,1.1,.605,.9,.34]
  }
  if(form==='tractor'){
    s.put(0,.22,0,1.9,.44,3.4,concrete)
    for(const d of [-1,1]){
      s.put(d*.8,1.14,-.6,1.4,.28,1.4,coal,wheel,undefined,0,across)
      s.put(d*.45,.82,1.05,.75,.16,.75,coal,wheel,undefined,0,across)
    }
    s.put(0,1.25,.45,.72,.7,1.6,red)
    s.put(0,1.3,1.3,.74,.78,.12,coal)
    s.put(0,1.25,-.6,1,.45,.7,red)
    s.put(0,1.65,-.85,.4,.12,.4,coal)
    s.bar(.2,1.6,.9,.2,2.3,.9,.08,coal)
    return [0,.22,1.705,1,.32]
  }
  // A shunting tank engine on a ballast bed with a short length of track.
  const k=small?.75:1
  s.put(0,.25,0,3*k,.5,9.6*k,concrete)
  for(const d of [-1,1])s.put(d*.72*k,.56,0,.08,.12,9.2*k,0x4b4642)
  for(const d of [-1,1])for(let i=0;i<4;i++)s.put(d*.68*k,1.12*k,(-2.4+i*1.4)*k,1.15*k,.14*k,1.15*k,red,wheel,undefined,0,across)
  s.put(0,1.85*k,0,2.4*k,.18*k,8*k,coal)
  s.put(0,2.6*k,.9*k,1.6*k,4.6*k,1.6*k,coal,drum,undefined,0,along)
  s.put(0,3.25*k,-2.4*k,2.5*k,2.6*k,2.6*k,coal)
  s.put(0,4.62*k,-2.4*k,2.7*k,.14*k,2.9*k,black)
  s.put(0,3.8*k,2.8*k,.5*k,.9*k,.5*k,coal,drum)
  s.put(0,3.55*k,.6*k,.6*k,.5*k,.6*k,coal,drum)
  s.put(0,2.5*k,3.4*k,1.5*k,.4*k,.3*k,red)
  return [0,.25,4.8*k+.005,1.1,.36]
}

function sculpt(s:Site,m:GenericMonument,form:string):Face|undefined{
  switch(form){
    case 'figure':{
      s.put(0,.2,0,2.3,.4,2.3,granite)
      s.put(0,.55,0,1.8,.3,1.8,granite)
      s.put(0,1.65,0,1.3,1.9,1.3,grey)
      s.put(0,2.67,0,1.5,.16,1.5,grey)
      figure(s,2.75,1.45,bronze,m.pose)
      return [0,1.75,.655,1.05,.5]
    }
    case 'group':
      s.put(0,.3,0,3.3,.6,3.3,concrete,drum)
      s.put(0,.75,0,1.6,.3,1.6,concrete,drum)
      for(const d of [-1,1])shifted(s,d*.42,0,()=>figure(s,.9,1.15,0xc2bcb0,d>0?'mace':undefined))
      return [0,.3,1.66,1.2,.3]
    case 'relief':
      s.put(0,.25,.1,4.8,.5,1.8,granite)
      s.put(0,2.1,-.2,4.2,3.2,.9,grey)
      shifted(s,0,.45,()=>figure(s,.5,1.25,bronze,'mace'))
      return [1.25,1.1,.26,1,.36]
    case 'bust':
      s.put(0,.2,0,1.2,.4,1.1,granite)
      s.put(0,1.2,0,.78,1.6,.68,grey)
      s.put(0,2.05,0,.9,.12,.78,black)
      s.put(0,2.32,0,.84,.5,.5,bronze,sleeve,undefined,0,turn(0,0,Math.PI))
      s.put(0,2.48,0,1.1,.42,.58,bronze,ball)
      head(s,0,2.98,.04,.78,bronze)
      return [0,1.4,.345,.62,.38]
    case 'stele':
      s.put(0,.2,0,2,.4,1,granite)
      s.put(0,2,0,1.25,3.2,.36,grey)
      s.put(0,3.1,.19,.42,.05,.42,bronze,shaft,undefined,0,along)
      return [0,1.25,.185,.95,.6]
    case 'obelisk':
      s.put(0,.25,0,2.1,.5,2.1,granite)
      s.put(0,.8,0,1.4,.6,1.4,grey)
      s.put(0,4.1,0,1.3,6,1.3,grey,shaft)
      s.put(0,7.2,0,.3,.3,.3,bronze,ball)
      return [0,.8,.705,1,.4]
    case 'flame':
      s.put(0,.12,0,2.6,.24,2.6,granite,drum)
      for(let i=0;i<5;i++)s.put(0,.3,0,.42,.12,2.1,black,undefined,undefined,i*Math.PI*2/5)
      s.put(0,.4,0,.5,.18,.5,bronze,drum)
      s.put(0,.25,1.12,.9,.5,.3,granite)
      return [0,.27,1.275,.8,.28]
    case 'cross':
      s.put(0,.2,0,1.5,.4,1,granite)
      s.put(0,1.65,0,.34,2.5,.24,grey)
      s.put(0,2.3,0,1.2,.3,.24,grey)
      return [0,.2,.505,.9,.3]
    case 'plaque':
      s.put(0,.25,0,1.6,.5,1,granite)
      s.put(0,.95,0,1.3,1.1,.35,grey,undefined,undefined,0,turn(-.18,0,0))
      return [0,.95,.18,1.05,.7,-.18]
    case 'idol':
      s.put(0,.75,0,.6,1.5,.45,0x9a8b78,rough)
      s.put(0,1.55,0,.32,.36,.3,0x9a8b78,ball)
      return
    case 'circle':
      s.put(0,.6,0,.6,1.2,.5,0x8f8577,rough)
      for(const [u,v] of ring)s.put(u,.45,v,.5,.95,.4,0x968b7c,rough,undefined,Math.atan2(u,v))
      return
    case 'wallPlaque':
      s.put(0,2.1,.015,.72,.5,.03,black)
      return [0,2.1,.032,.64,.42]
  }
  return vehicle(s,form,!!m.small)
}

// Granite apron levelled at the centre; its skirt reaches the lowest corner.
function apron(s:Site,w:World,m:GenericMonument,form:string,y:number){
  if(form==='wallPlaque'||form==='idol')return
  const [fw,fd]=footprint(m),r=form==='circle'?11:0,aw=r||fw+1.6,ad=r||fd+1.6
  const c=Math.cos(m.yaw),n=Math.sin(m.yaw)
  let low=y
  for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
    low=Math.min(low,w.ground(m.p[0]+u*aw/2*c+v*ad/2*n,m.p[1]-u*aw/2*n+v*ad/2*c))
  }
  const bottom=low-y-.3
  s.put(0,(bottom+.06)/2,0,aw,.06-bottom,ad,form==='circle'?0x8d8270:paving,form==='circle'?drum:undefined)
}

let atlas:T.MeshStandardMaterial|undefined
const cols=4,rows=16,cellW=256,cellH=128
function lettering(texts:string[]){
  const c=document.createElement('canvas')
  c.width=cols*cellW;c.height=rows*cellH
  const g=c.getContext('2d')!
  g.fillStyle='#2a2728';g.fillRect(0,0,c.width,c.height)
  g.fillStyle='#d6bf7c';g.textAlign='center';g.textBaseline='middle'
  texts.forEach((text,i)=>{
    const x=(i%cols)*cellW,y=Math.floor(i/cols)*cellH
    for(let size=30;size>=11;size--){
      g.font=`bold ${size}px Georgia`
      const lines:string[]=[]
      for(const word of text.split(' ')){
        const last=lines.length-1
        if(last>=0&&g.measureText(lines[last]+' '+word).width<cellW-24)lines[last]+=' '+word
        else lines.push(word)
      }
      if(lines.length*size*1.2>cellH-16||lines.some(l=>g.measureText(l).width>cellW-24))continue
      lines.forEach((l,j)=>g.fillText(l,x+cellW/2,y+cellH/2+(j-(lines.length-1)/2)*size*1.2))
      break
    }
  })
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return new T.MeshStandardMaterial({map,roughness:.55,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
}

function plates(list:Plate[],cells:Map<string,number>){
  const pos:number[]=[],uv:number[]=[],index:number[]=[]
  for(const {m,w,h,text} of list){
    const i=cells.get(text)!,u0=(i%cols)/cols,v1=1-Math.floor(i/cols)/rows,v0=v1-1/rows,base=pos.length/3
    for(const [x,y,u,v] of [[-w/2,-h/2,u0,v0],[w/2,-h/2,u0+1/cols,v0],[w/2,h/2,u0+1/cols,v1],[-w/2,h/2,u0,v1]]){
      const p=new T.Vector3(x,y,0).applyMatrix4(m)
      pos.push(p.x,p.y,p.z);uv.push(u,v)
    }
    index.push(base,base+1,base+2,base,base+2,base+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  const mesh=new T.Mesh(g,atlas)
  mesh.receiveShadow=true
  mesh.matrixAutoUpdate=false
  // Lettering is unreadable past a few dozen metres.
  const lod=new T.LOD()
  lod.addLevel(mesh,0)
  lod.addLevel(new T.Object3D(),140)
  lod.position.copy(g.boundingSphere!.center)
  mesh.position.copy(g.boundingSphere!.center).negate()
  mesh.updateMatrix()
  return lod
}

// One site per 256 m square keeps neighbouring memorials in shared draws
// while distant squares stay frustum-culled.
export function genericMonumentSites(w:World,site:()=>Site,add:RegisterLandmark){
  const texts=[...new Set(genericMonuments.map(m=>m.plaque??m.name).filter((t):t is string=>!!t))]
  const cells=new Map(texts.map((t,i)=>[t,i]))
  const squares=new Map<string,GenericMonument[]>()
  for(const m of genericMonuments){
    const k=Math.floor(m.p[0]/256)+','+Math.floor(m.p[1]/256)
    squares.set(k,[...squares.get(k)??[],m])
  }
  for(const [square,list] of squares)add('memorials-'+square,list.map(m=>m.p),25,group=>{
    const s=site(),labels:Plate[]=[]
    for(const m of list){
      const form=formOf(m),y=w.ground(...m.p)
      s.at(m.p[0],y,m.p[1],m.yaw)
      apron(s,w,m,form,y)
      const plate=sculpt(s,m,form)
      const text=m.plaque??m.name
      if(!plate)continue
      const [x,py,z,pw,ph,tilt=0]=plate
      const lean=turn(tilt,0,0),back=new T.Vector3(0,0,-.012).applyQuaternion(lean)
      s.put(x+back.x,py+back.y,z+back.z,pw+.08,ph+.08,.02,text?black:bronze,undefined,undefined,0,lean)
      if(text)labels.push({m:new T.Matrix4().makeRotationY(m.yaw).setPosition(m.p[0],y,m.p[1])
        .multiply(new T.Matrix4().makeTranslation(x,py,z+.002)).multiply(new T.Matrix4().makeRotationX(tilt)),w:pw,h:ph,text})
    }
    s.finish(group)
    if(labels.length){atlas??=lettering(texts);group.add(plates(labels,cells))}
  })
}
