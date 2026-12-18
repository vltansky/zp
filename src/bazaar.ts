import {BoxGeometry,IcosahedronGeometry} from 'three'
import {detailFrame} from './detailPlay.ts'
import type {MapDetail} from './mapDetail.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const canvas=[0x366e76,0x526c99,0xb45039,0xd0a352,0x497762,0x853e39]
const cloth=[0x243c5b,0xcccbc1,0x9a5942,0x5b707d,0x473c4f,0xd4a764]
const harvest=[0xaf3523,0x718936,0xd18a29,0x8eae4e,0x784439,0xbda356]
const iron=0x484d49,cream=0xe1d6b6
const fruit=new IcosahedronGeometry(.5)
// Bake each half of the pitched tarp once so all markets share the
// same instance batches. The ridge follows the counter, even on slopes.
const panels=[-1,1].map(s=>new BoxGeometry(1,.05,Math.hypot(1.35,.36)).rotateX(s*Math.atan2(.36,1.35)))
type Stand=ReturnType<typeof detailFrame>

function crates({block}:Stand,u:number,h:number,n:number){
  for(let j=0;j<3;j++){
    const x=u+(j-1)*.87,color=harvest[(n+j)%harvest.length]
    block([x,h+.08,.31],.8,.16,.72,0x865634)
    block([x,h+.155,.31],.75,.065,.67,color)
    for(let k=0;k<6;k++)
      block([x+(k%3-1)*.235,h+.21,.15+Math.floor(k/3)*.29],.23,.19,.26,color,k,fruit)
    block([x,h+.12,.68],.8,.045,.025,0xb68652)
    if(j===1)block([x+.14,h+.245,.65],.21,.14,.024,0xe6d6a1)
  }
}

function garments({block,rod}:Stand,u:number,h:number,n:number){
  block([u,h+1.27,-.36],2.85,.036,.036,iron)
  for(let j=0;j<4;j++){
    const x=u+(j-1.5)*.67,color=cloth[(j+n)%cloth.length]
    for(const s of [-1,1]){
      rod([x,h+1.27,-.36],[x+s*.25,h+1.11,-.36],.02,cream)
      rod([x+s*.16,h+1.05,-.36],[x+s*.29,h+.85,-.36],.1,color,.17)
    }
    block([x,h+.78,-.36],.42,.68,.09,color)
    block([x,h+1.1,-.31],.15,.054,.02,iron)
    block([x,h+.065,.26],.54,.13,.49,cloth[(n+j+2)%cloth.length])
  }
}

export function drawBazaar(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const {seed,produce,quiet,entryEnd}=r.bazaar!
  const angle=r.angle!,stand=detailFrame(batch,r.p[0],angle,height)
  const {block,ground,shadow,rod}=stand
  // Step the stalls on sloping ground. Distant paired bays retain the
  // same roofline and counter footprint without tiny merchandise.
  const width=lod===2?6:3
  for(let j=0;j<12/width;j++){
    const u=-6+(j+.5)*width,n=seed+Math.floor(j*width/3)*7
    const y=ground(u,0),h=y+.83,color=canvas[(n+Math.floor(n/7))%canvas.length]
    const shut=quiet&&n%3!==0
    block([u,y+.24,0],width-.05,1.12,1.58,shut?0x827f72:0x756550)
    if(lod===2){
      block([u,y+2.49,0],width,.24,2.7,color)
      block([u,y+1.57,shut?.68:-.73],width,1.66,.1,0x5b605e)
      continue
    }
    shadow(u,0,4.5,3.65)
    for(const s of [-1,1]){
      block([u,y+2.53,s*.675],3,1,1,color,0,panels[s===1?1:0])
      block([u,y+2.26,s*1.32],3,.2,.06,color)
      block([u,y+2.17,s*1.32],3,.038,.075,cream)
      const x=u+s*1.44
      block([x,y+1.13,.69],.06,2.4,.06,iron)
      if(!lod)rod([x,y+1.88,.69],[x,y+2.35,1.32],.036,iron)
    }
    block([u,y+1.54,-.75],2.98,1.72,.08,shut?0x78796f:0x545753)
    block([u,h,0],2.97,.075,1.65,0xb99c75)
    if(shut){
      block([u,y+1.55,.67],2.83,1.47,.07,0x93988e)
      if(!lod)for(let k=0;k<8;k++)block([u,h+.08+k*.18,.715],2.82,.023,.025,0x676e68)
    }else if(lod===1){
      block([u,h+.12,.22],2.7,.24,.73,produce?harvest[n%6]:cloth[n%6])
    }else if(produce)crates(stand,u,h,n)
    else garments(stand,u,h,n)
    if(!lod&&j%2===0)for(let k=-2;k<=2;k++)
      block([u+k*.59,y+2.245,1.36],.26,.158,.018,cream)
  }
  // The first pair frames the aisle with a high crossbar. Its uprights
  // sit inside the existing counter ends, leaving the passage unobstructed.
  if(entryEnd){
    const end=entryEnd
    const base=ground(end,.68)
    block([end,base+1.57,.68],.15,3.17,.15,iron)
    block([end,base+1.55,.68],.18,.23,.2,cream)
    if(end<0){
      const other=ground(end,5.12)
      rod([end,base+3,.68],[end,other+3,5.12],.32,canvas[seed%6],.18)
    }
  }
}
