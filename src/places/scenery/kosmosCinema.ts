import {Face} from '../../masonry.ts'
import type {BuildingHooks} from '../place.ts'

const tile=0xba9983,mosaic=0x966c60,steel=0x483e37,tar=0x64605b

// The original unlit metal emblem survived the closure. The ring and
// diagonal around the middle letters are visible both before and after 2016.
function emblem(f:Face,y:number,lod:number){
  const x=f.length*.71
  if(lod===2)return
  for(const v of [.43,1.51])f.panel(x,y+v,10.4,.063,.06,steel)
  for(const [i,c] of [...'КОСМОС'].entries())
    f.text(c,x+(i-2.5)*1.66,y,1.92,.19,0x703e2d)
  const n=lod?12:24
  for(let i=0;i<n;i++){
    const pt=(k:number,r:number):[number,number,number]=>
      [x+Math.cos(k*2*Math.PI/n)*r,y+.91+Math.sin(k*2*Math.PI/n)*r,.21]
    f.poly(pt(i,1.48),pt(i+1,1.48),pt(i+1,1.36),pt(i,1.36),steel)
  }
  f.poly([x-1.5,y-.38,.23],[x+1.55,y+2.42,.23],[x+1.6,y+2.54,.23],[x-1.55,y-.26,.23],steel)
}

// 1967 cinema, project 2-06-15/69. The low foyer turns the corner
// towards Radio Street. No lit windows, trading names or usable doors.
export const cinema:BuildingHooks={shell({building:{p},ring,b,bottom,y,lod,cap}){
  if(p.length!==8)return false
  const roof=y+6.35,high=y+10.48
  cap(b,ring,roof,tar)
  // The setback in the NW wall marks the front of the auditorium.
  const hall=[p[2],p[3],p[4],[p[4][0]+p[2][0]-p[3][0],p[4][1]+p[2][1]-p[3][1]]] as typeof p
  cap(b,hall.slice().reverse(),high,tar)
  for(const [i,a] of hall.entries()){
    const f=new Face(hall[(i+1)%4],a,b),w=f.length
    f.panel(w/2,roof,w,high-roof,0,tile,b.brick)
    f.box(w/2,high-.16,w+.18,.18,.12,.15,tar)
    if(i===2)emblem(f,roof+1.15,lod)
    if(lod===2)continue
    for(let x=1.25;x<w;x+=1.25)f.panel(x,roof,.034,high-roof-.16,.018,0x967561)
    for(let x=2.4;x<w-1;x+=4.65)f.panel(x,roof+2.4,.65,.32,.027,steel)
  }
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%8],a,b),w=f.length,m=w/2
    const glazed=i===6||i===7,lintel=roof-1.62
    f.panel(m,bottom,w,roof-bottom,0,glazed?0x252c2c:tile,b.stucco)
    f.panel(m,bottom,w,y+.44-bottom,.025,0x817a6f)
    if(!glazed)continue
    f.box(m,lintel,w+.98,1.62,.98,1.05,mosaic,true)
    f.box(m,roof-.08,w+1,.1,1.01,1.1,tar)
    const n=i===7?20:10,span=w/n
    for(let j=0;j<n;j++){
      const x=(j+.5)*span
      f.panel(x,y+.5,span-.11,lintel-y-.56,.036,[0x344042,0x454645,0x2a3032,0x34322e][j%4])
      f.panel(x-span/2+.05,y+.42,.1,lintel-y-.42,.08,steel)
      if(lod===2)continue
      const doors=i===6&&j>=3&&j<7
      f.panel(x,y+2.9,span,.13,.092,steel)
      if(doors)f.panel(x,y+.5,.085,2.4,.094,steel)
      else f.panel(x,y+1.22,span,.08,.094,steel)
      if(!lod){
        f.box(x,lintel-.04,.24,.05,.6,.24,steel)
        f.panel(x-span/2+.025,y+.42,.025,lintel-y-.42,.1,0xa3917d)
      }
    }
  }
  return true
}}
