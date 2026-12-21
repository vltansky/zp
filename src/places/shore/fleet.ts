import * as T from 'three'
import type {Batch} from '../../streetBatch.ts'
import type {World,Cell} from '../../geography.ts'
import {deckAngle} from '../../quayPlan.ts'

const canopy=new T.SphereGeometry(.5,24,9,0,Math.PI*2,0,Math.PI/2)
const ring=new T.TorusGeometry(.415,.085,8,18)
const egg=new T.SphereGeometry(.5,12,9)
const neck=new T.TubeGeometry(new T.CatmullRomCurve3([
  new T.Vector3(.31,.14,0),new T.Vector3(.43,.34,0),new T.Vector3(.36,.62,0),new T.Vector3(.5,.72,0)
]),12,.051,7,false)
const white=0xf3efe4
export const huts=[[-674,1348],[-658,1358]]
export const flock=[[-670,1353,.2],[-668,1355,-.73],[-660,1362,2.3],[-656,1364,1.8],[-652,1367,2]]
export const restaurant=[-837,1395.8,2.23] as const
export const launch=[-844,1455,deckAngle] as const
const hull=new T.ExtrudeGeometry(new T.Shape([
  [-.5,-.36],[-.38,-.5],[.23,-.5],[.4,-.29],[.5,0],[.4,.29],[.23,.5],[-.38,.5],[-.5,.36]
].map(([x,y])=>new T.Vector2(x,y))),{depth:1,bevelEnabled:false})
hull.rotateX(-Math.PI/2)
hull.translate(0,-.5,0)

function boat(b:Batch,x:number,z:number,a:number,wood:boolean,lod:number){
  const u=Math.cos(a),v=Math.sin(a),h=14.5
  const length=wood?20:28,width=wood?6.2:5.6,paint=wood?0x623724:0x235c7c,trim=wood?0xca9344:white
  function part(s:number,t:number,y:number,w:number,d:number,height:number,col:number,g?:T.BufferGeometry){
    b.block(x+s*u-t*v,h+y,z+s*v+t*u,w,height,d,col,-a,g)
  }
  part(-.4,0,.28,length-1,width-.55,1.14,paint,hull)
  part(0,0,1,length,width,.72,paint,hull)
  part(0,0,1.41,length+.04,width+.08,.12,trim,hull)
  const cabin=wood?11:18
  part(-2,0,2.64,cabin,4.52,2.33,wood?0x885135:white)
  part(-2,0,3.86,cabin+.69,4.96,.2,trim)
  for(const side of [-1,1]){
    for(let j=0;j<cabin-1;j++)part(-2.5-cabin/2+j+1.5,side*2.27,2.78,.78,.056,1.14,0x1b3b4e)
    part(-2,side*2.41,4.74,cabin+.36,.06,.08,wood?trim:paint)
    for(let j=0;j<=cabin;j++)part(-2-cabin*.5+j,side*2.41,4.34,.055,.055,.8,trim)
    if(lod<2)for(let j=-6;j<=4;j+=2)part(j,side*(width/2+.08),.94,.48,.26,.74,0x242525,egg)
  }
  for(const side of [-1,1]){
    const end=-2+side*(cabin*.5+.026)
    for(const cross of [-1.48,-.49,.49,1.48])part(end,cross,2.78,.064,.83,1.16,0x28475a)
    part(end,0,2.09,.075,4.65,.12,trim)
    if(wood)for(let j=0;j<4;j++)part(-1,side*3.108,.77+j*.155,10,.038,.04,0xa16333)
    for(const s of [-5,1])part(s,side*2.5,4.36,.67,.67,.67,0xe45824,ring)
  }
  if(wood){
    // Cream upper terrace visible from the excursion boat in June 2016.
    part(-2,0,5.85,11.76,6.12,4.25,0xffe6ae,canopy)
    for(const s of [-7.1,-4,-1,2.8])for(const side of [-1,1])part(s,2.37*side,4.91,.09,.09,1.94,paint)
    for(const s of [-5,2.6]){
      const top=s<0?11.8:10.5
      part(s,0,top/2+2,.23,.23,top-4,0x573626)
      for(const y of [top-.7,top-3]){
        part(s,0,y,.135,6.7,.135,0x74432b)
        for(let j=-2;j<=2;j++)part(s,j*1.08,y-.14,.36,1.34,.46,0xe4d8be,egg)
      }
      for(const side of [-1,1]){
        const t=side*2.33
        b.rod(x+s*u,h+top,z+s*v,x+s*u-t*v,h+3.97,z+s*v+t*u,.043,0x32251c)
      }
      part(s-.63,0,top-.31,1.26,.046,.65,0x251f1e)
    }
    b.rod(x+6*u,h+1.48,z+6*v,x+13*u,h+4.1,z+13*v,.19,0x82512c)
    b.rod(x+13*u,h+4.1,z+13*v,x+2.6*u,h+9,z+2.6*v,.05,0x483226)
  }else{
    // DSC_1719_1 shows paired orange rings and a blue rail over white posts.
    for(const side of [-1,1]){
      part(-11.9,side*1.7,2.03,2.7,.075,.075,paint)
      for(const s of [-13.2,-12,-10.6])part(s,side*1.7,1.75,.062,.062,.57,white)
      part(-12,side*1.79,1.94,.78,.78,.78,0xe45721,ring)
    }
    part(-13.64,0,2.95,.068,.068,3,white)
    part(-14.28,0,4.17,1.29,.035,.42,0x0869b6)
    part(-14.28,0,3.75,1.29,.035,.42,0xffcd27)
    part(4,0,4.93,3.25,4.11,2,white)
    part(4,0,5.15,3.29,4.15,.93,0x244154)
    part(4,0,6,3.78,4.53,.19,white)
    part(-4,0,6.22,12,4.71,.17,0x3488a4)
    for(const side of [-1,1])for(let j=0;j<5;j++)part(-9.8+j*2.85,side*2.22,5.06,.085,.085,2.2,white)
    part(4,0,7,.074,.074,2,white)
    part(4,0,7.5,.075,1.1,.073,white)
  }
}

export function waterfront(w:World,c:Cell,b:Batch,lod:number){
  if(!c.water.length)return
  if(w.near(restaurant[0],restaurant[1])===c)boat(b,...restaurant,true,lod)
  if(w.near(launch[0],launch[1])===c)boat(b,...launch,false,lod)
  for(const [x,z] of huts)if(w.near(x,z)===c){
    const h=w.height(x,z)
    b.block(x,h+.09,z,2.43,.24,2.13,0x97613a)
    b.block(x,h+.64,z,1.45,.93,1.41,0xddae6a)
    b.block(x,h+.54,z+.71,.65,.66,.024,0x362723)
    for(const sign of [-1,1])b.lean(x+sign*.435,h+1.3,z,1.12,.11,1.84,0x426f62,0,-sign*.59)
    b.block(x,h+1.26,z,.71,.57,1.39,0xd6ac77)
  }
  if(lod===2)return
  for(const [x,z,a] of flock)if(w.near(x,z)===c){
    const h=w.height(x,z)
    function oval(s:number,t:number,y:number,width:number,height:number,depth:number,color:number){
      b.block(x+s*Math.cos(a)+t*Math.sin(a),h+y,z-s*Math.sin(a)+t*Math.cos(a),width,height,depth,color,a,egg)
    }
    oval(0,0,.115,1.07,.44,.53,white)
    for(const side of [-1,1])oval(-.1,side*.17,.212,.76,.32,.24,0xe4e1d6)
    b.block(x,h,z,1,1,1,white,a,neck)
    oval(.52,0,.72,.24,.16,.16,white)
    oval(.65,0,.69,.16,.082,.082,0xd5651c)
    if(!lod)for(const side of [-1,1])oval(.569,side*.071,.75,.032,.036,.027,0x171519)
  }
}
