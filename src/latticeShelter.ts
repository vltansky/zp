import * as T from 'three'
import {device} from './deviceProfile.ts'
import {detailFrame,round} from './detailPlay.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const blue=0x285399,yellow=0xe2b728,rust=0x59493d
const steel=new T.MeshStandardMaterial({roughness:.8,metalness:.12,side:T.DoubleSide})
const up=new T.Vector3(0,1,0)
function sheet(){
  const roof=new T.PlaneGeometry(5.14,2.23,224,1).rotateX(-Math.PI/2),v=roof.attributes.position
  for(let i=0;i<v.count;i++)v.setY(i,.021*Math.sin(i%225*Math.PI*.5)+v.getZ(i)*.031)
  roof.computeVertexNormals()
  return roof
}
const corrugated=sheet()

const paving=new T.PlaneGeometry()
let inscription:T.MeshStandardMaterial|undefined

// Build once on the renderer thread. Importing geometry for offline checks
// must not require a DOM or allocate a new texture for every streamed visit.
function stencil(){
  if(inscription)return inscription
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=320
  const g=canvas.getContext('2d')!
  g.textAlign='center'
  g.font='bold 106px Arial'
  for(const [j,line] of ['УКРАЇНА','ЄДИНА'].entries()){
    g.fillStyle=j?'#407ab6':'#dfc155'
    let i=0
    for(const char of line){
      g.fillText(char,256+(i-(line.length-1)/2)*67,104+j*105+Math.sin(i*14)*6,65)
      i++
    }
  }
  for(let i=0;i<2;i++){
    g.fillStyle=i?'#dfc155':'#407ab6'
    g.beginPath()
    g.arc(256,263,42,Math.PI*i,Math.PI*(i+1))
    g.fill()
  }
  for(let i=1;i<8000;i++)g.clearRect(i*139%512,i*i*17%319,2,1.5)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(4,device.anisotropy)
  inscription=new T.MeshStandardMaterial({map,roughness:1,transparent:true,opacity:.78,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,depthWrite:false})
  return inscription
}

// Panoptikon, 28 July 2014. The noticeboard occupies one end, with
// a short seat across it. The view through the middle stays unobstructed.
export function latticeShelter(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const {block,ground,shadow}=detailFrame(batch,r.p[0],r.angle??0,height)
  const at=frame(r),[x,z]=at(0,0)
  if(!lod)batch.stamp(corrugated,steel,x,height(x,z)+2.58,z,1,1,1,
    new T.Quaternion().setFromAxisAngle(up,-r.angle!),0x80756a)
  else block([0,2.58,0],5.14,.048,2.23,0x756e65)
  for(const v of [-.76,.76])block([0,2.51,v],4.91,.068,.048,blue)
  for(let i=-3;i<=3;i++)block([i*.798,2.49,0],.043,.067,2.06,blue)
  for(const u of [-1.68,1.68]){
    for(const v of [-.34,.34]){
      const base=ground(u,v)
      block([u,base/2+.115,v],.079,.36-base,.078,blue)
      block([u,2.35,v],.057,.26,.054,v>0?yellow:blue)
      if(!lod)shadow(u,v,.48)
    }
    for(const v of [-.63,.63])for(let i=0;i<4;i++){
      block([u,.51+i*.5,v],.051,.502,.052,(i+(v>0?1:0))%3?blue:yellow)
    }
    for(const y of [.26,1.25,2.25])block([u,y,0],.054,.054,1.31,y>2?blue:yellow)
  }
  for(const [v,y,h,tint] of [[-.23,.74,.96,blue],[.15,.748,.977,yellow],[0,1.75,.98,blue]])
    block([1.68,y,v],.053,h,.054,tint)
  for(const [y,v,span,tint] of [[2.03,-.31,.63,yellow],[1.76,.31,.63,blue],[1.48,-.31,.63,blue],
      [.91,.39,.48,yellow],[.79,-.04,.39,blue],[.61,-.42,.41,blue]])
    block([1.68,y,v],.053,.047,span,tint)
  block([-1.68,1.26,0],.057,1.96,1.21,0x936f46)
  for(let i=0;i<3;i++)block([-1.59+i*.112,.328,0],.106,.05,1.39,i%2?blue:yellow)
  if(!lod){
    for(const side of [-1,1]){
      block([-1.68+side*.032,2.13,0],.01,.13,1.17,blue)
      for(let i=0;i<19;i++){
        const y=1.99-.16*Math.floor(i/5),v=(i%5-2)*.222
        const t=-1.68+side*(.035+.001*(i%4))
        block([t,y,v],.003,.147,.209,[0xd4caaf,0xb1aca0,0xc7ab52,0xc1c5b9][i%4])
        for(let k=0;k<3;k++)block([t+side*.003,y+.043-k*.032,v],.003,.012,.11+.026*((i+k)%4),k?rust:blue)
      }
    }
    const [px,pz]=at(-.35,.13)
    const turn=new T.Quaternion().setFromAxisAngle(up,Math.PI/2-(r.angle??0))
    turn.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2))
    batch.stamp(paving,stencil(),px,height(px,pz)+.039,pz,1.55,1.14,1,turn,0xffffff)
    shadow(-1.57,0,1.5,2.1)
    shadow(0,0,5.7,2.74)
  }
  // The small two-tone litter box is attached to the concrete pole in
  // the period photo. It replaces the generic freestanding street sign.
  const u=-2.97,v=1.31,b=ground(u,v)
  block([u,b+2.87,v],.37,5.85,.37,0x888782,0,round)
  for(const i of [0,1])block([u,b+.76+i*.39,v],.38,.39,.38,i?blue:yellow,0,round)
  block([u-.231,b+.42,v],.276,.57,.252,blue)
  block([u-.231,b+.42,v+.13],.256,.52,.013,yellow)
  block([u-.231,b+.699,v],.227,.014,.202,0x323234)
  if(!lod){
    for(let i=0;i<13;i++){
      const t=(i%4-1.5)*.54,h=1.39+.073*i
      block([u+.187*Math.sin(t),b+h,v+.187*Math.cos(t)],.085,.063+.032*(i%3),.007,
        [0xaea999,0xb5b5a9,0x7e786d,0xccc4aa][i%4],t)
    }
    shadow(u,v,.84)
  }
}
