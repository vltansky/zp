import {Face} from '../masonry.ts'
import type {Elevation} from '../types.ts'
import type {Place} from './place.ts'
import {hallHeight,officeHeight,officeWidth,works} from './scenery/sobornyiWorksPlan.ts'

const panel=0x939ea9,pearl=0xbcc2c4,trim=0xd2d3d2,mullion=0x616c75,plinth=0x646970

function office(f:Face,y:number,bottom:number,lod:number,grade:Elevation){
  const n=44,w=officeWidth/n,left=f.length-officeWidth,x=left+officeWidth/2
  const ground=(u:number)=>grade(f.x+f.u*u,f.z+f.v*u)
  const top=y+officeHeight
  f.box(x,bottom,officeWidth,top-bottom,.15,15.5,panel,true)
  f.box(x,top-.16,officeWidth+.16,.16,.25,.46,mullion)
  for(let j=0;j<n;j++){
    const u=left+(j+.5)*w
    const low=ground(u)+.73
    f.panel(u,bottom,w,low-bottom,.17,plinth)
    if(lod===0)f.panel(u-w/2,low,.034,top-low,.18,mullion)
    for(let k=0;k<4;k++){
      const lintel=top-1.75-(3-k)*3.68
      const sill=k?lintel-2.24:Math.max(lintel-2.8,low)
      f.panel(u,sill-.07,w-.03,lintel-sill+.14,.19,trim)
      f.pane(u,sill,w-.15,lintel-sill,.22,(j*3+k)%12,0x919faa)
      if(!lod)f.panel(u,lintel-.53,w-.13,.062,.24,trim)
    }
  }
  for(let k=0;k<4;k++)f.box(x,top-1.69-k*3.68,officeWidth,.08,.33,.19,mullion)
  // Door near the north end, seen from the opposite pavement in 2015.
  const door=f.length-5.5,h=ground(door)
  f.box(door,h-.23,4.06,3.41,.29,.19,mullion)
  for(const side of [-1,1])f.pane(door+side*.88,h,1.64,2.79,.32,6,0x46505b)
  f.box(door,h+3.15,4.58,.18,1.17,1.23,pearl)
}

function workshop(f:Face,h:number,lod:number,grade:Elevation){
  const len=f.length-officeWidth,n=Math.round(len/5.6),pitch=len/n
  f.box(len/2,h-.17,len,.2,.26,.29,trim)
  for(let j=0;j<n;j++){
    const x=pitch*(j+.5),ground=grade(f.x+x*f.u,f.z+x*f.v)
    const top=h-2.47
    for(const side of [-1,1]){
      const u=x+pitch*side*.18
      f.panel(u,ground+1.05,1.38,top-ground-1.05,.05,trim)
      f.pane(u,ground+1.17,1.14,top-ground-1.29,.07,j%12,0x828e92)
      if(!lod)for(const dy of [1,2,3])f.panel(u,top-dy,1.17,.065,.09,trim)
    }
    f.panel(x,h-2.09,pitch,1.71,.04,trim)
    f.pane(x,h-1.99,pitch-.13,1.5,.07,(j+4)%12,0x727d89)
    if(lod<2){
      for(const k of [-1,0,1])f.panel(x+pitch*k/4,h-2.02,.065,1.59,.09,trim)
      f.panel(x,h-1.48,pitch,.061,.097,trim)
    }
    if(!lod)for(let k=0;k<5;k++)f.panel(x+pitch*(k/5-.5),ground,.022,h-ground,.027,0x8c959b)
  }
}

export const place:Place={name:'sobornyi-works',buildings:[[works,{shell({building,b,ring,bottom,y,lod,cap,elevation}){
  const p=building.p,h=y+hallHeight
  cap(b,ring,h,0x7c8081)
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),m=f.length/2
    f.panel(m,bottom,f.length,h-bottom,0,pearl,b.paint)
    if(i===1){
      office(f,y,bottom,lod,elevation)
      workshop(f,h,lod,elevation)
    }
  }
  return true
}}]]}
