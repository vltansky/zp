import {column,inward,rake} from '../classicalParts.ts'
import {markDoor} from '../doorways.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face,type Vertex} from '../masonry.ts'
import type {Elevation} from '../types.ts'
import type {Place} from './place.ts'
import {portico,side,stair,theatre} from './entrances/youthTheatre.ts'

const wall=0xb4a58e,cream=0xeee9db,shadow=0x938979,stone=0x807269,wood=0x563832
type Lod=0|1|2

function windowBay(f:Face,x:number,y:number,lod:Lod){
  f.panel(x,y,1.75,2.29,.04,cream)
  f.panel(x,y+.12,1.45,2.03,.06,0x48423c)
  if(lod===2)return
  f.pane(x,y+.2,1.29,1.88,.08,3,0x958b7f)
  f.box(x,y,1.94,.14,.22,.19,cream)
  if(!lod)f.panel(x,y+1.55,1.31,.08,.1,wood)
}

function door(f:Face,x:number,y:number,lod:Lod){
  f.panel(x,y,1.83,2.98,.08,wood)
  if(lod)return
  markDoor(f,'door',x,y,{name:'Театр молоді'})
  f.panel(x,y,.06,2.98,.11,0x382c24)
  for(const s of [-1,1]){
    f.box(x+s*.13,y+.88,.05,.49,.19,.11,0xae9268)
    f.panel(x+s*.46,y+1.56,.69,1.2,.12,0x302b27)
  }
}

function arch(f:Face,x:number,y:number,lod:Lod,entry:boolean){
  const n=lod===2?6:14,h=y+2.74
  const at=(i:number,r:number):Vertex=>[x+r*Math.cos(i*Math.PI/n),h+r*Math.sin(i*Math.PI/n),.062]
  for(let i=0;i<n;i++){
    f.poly([x,h,.062],at(i,.97),at(i+1,.97),[x,h,.062],shadow)
    f.poly(at(i,.97),at(i,1.23),at(i+1,1.23),at(i+1,.97),cream)
  }
  f.panel(x,y,2.46,2.74,.04,cream)
  f.panel(x,y,1.94,2.74,.06,shadow)
  if(entry)door(f,x,y,lod)
  else windowBay(f,x,y+.49,lod)
}

function pillar(f:Face,x:number,g:number,beam:number,main:boolean,lod:Lod){
  const {base,depth}=main?portico:side,p=inward(f,x,depth),sides=lod===2?8:16
  f.box(x,g-.1,base,.32,depth+base/2,base,stone)
  column(f.batches,p,g+.22,beam-.32,base*.41,sides,cream)
  if(lod<2){
    column(f.batches,p,g+.2,g+.41,base*.48,sides,cream)
    column(f.batches,p,beam-.65,beam-.32,base*.47,sides,cream)
    if(main&&!lod)for(let j=-2;j<=2;j++)f.box(x+j*.21,beam-.66,.12,.35,depth+.55,.24,cream)
  }
  f.box(x,beam-.32,base+.14,.32,depth+base/2+.07,base+.14,cream)
}

function main(f:Face,g:number,lod:Lod){
  const m=f.length/2,beam=g+8.49
  for(let i=0;i<stair.count;i++){
    const d=stair.landing+i*tread
    f.box(m,g-i*riser-1.5,stair.width,1.5,d,i?tread:d,stone)
    if(lod<2)f.box(m,g-i*riser-.043,stair.width,.043,d+.026,.065,0xb1a393)
  }
  for(const x of portico.axes)pillar(f,m+x,g,beam,true,lod)
  for(const i of [-1,0,1]){
    const x=m+i*3.86
    arch(f,x,g,lod,i===0)
    windowBay(f,x,g+4.93,lod)
  }
  f.box(m,beam,21,1.55,2.69,2.74,cream)
  f.box(m,beam+1.55,21.42,.35,2.98,3.04,cream)
  if(!lod)for(let i=-27;i<=27;i++)f.box(m+.37*i,beam+1.23,.19,.32,2.86,.18,cream)
  const h=beam+1.9
  f.box(m,h,19.94,.86,2.59,2.8,wall,true)
  f.box(m,h+.74,20.24,.12,2.72,2.96,cream,true)
  f.box(m,h+.86,12.5,.84,2.59,2.8,wall,true)
  f.poly([m-6.25,h+1.7,2.59],[m+6.25,h+1.7,2.59],[m,h+2.17,2.59],[m,h+2.17,2.59],wall)
  rake(f,m-6.4,h+1.69,m,h+2.16,.14,2.74,3,cream)
  rake(f,m,h+2.16,m+6.4,h+1.69,.14,2.74,3,cream)
  f.text('ТЕАТР',m,h+.28,1.38,2.77,0xffdc8a)
}

function northeast(f:Face,high:number,height:Elevation,lod:Lod){
  const beam=high-.7
  for(const x of side.axes){
    const u=x+side.center
    pillar(f,u,height(...inward(f,u,side.depth)),beam,false,lod)
  }
  for(const i of [-1,0,1]){
    const x=side.center+4.4*i
    door(f,x,height(...inward(f,x,0)),lod)
    windowBay(f,x,beam-3.46,lod)
  }
  f.box(side.center,beam,15.35,.65,1.58,1.6,cream)
  f.box(side.center,beam+.65,15.8,.24,1.81,1.84,cream)
}

export const place:Place={name:'youth-theatre',buildings:[[theatre,{shell({building:{p},ring,elevation,b,bottom,cap,lod}){
  if(p.length!==4||Math.abs(p[1][0]-1902.07)>.2)return false
  const face=new Face(p[1],p[0],b),[x,z]=inward(face,face.length/2,0)
  const g=floorAboveStairToe(x,z,face.u,face.v,elevation,stair),high=g+10.1
  cap(b,ring,high,stone)
  for(let i=0;i<4;i++){
    const f=new Face(p[(i+1)%4],p[i],b),w=f.length
    f.panel(w/2,bottom,w,high-bottom,0,wall)
    f.panel(w/2,bottom,w,g+.31-bottom,.019,stone)
    f.box(w/2,high-.42,w+.42,.48,.35,.38,cream)
    f.box(w/2,high-.64,w+.31,.14,.21,.24,cream)
    if(!i){main(f,g,lod);continue}
    if(i===1)northeast(f,high,elevation,lod)
    const bays=Math.floor(w/4.5)
    for(let k=0;k<bays;k++){
      const u=w*(k+.5)/bays
      if(i===1&&Math.abs(u-side.center)<8.6)continue
      windowBay(f,u,g+1.49,lod)
      windowBay(f,u,g+5.68,lod)
    }
  }
  return true
}}]]}
