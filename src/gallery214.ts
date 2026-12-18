import {Face,type Batches,type Vertex} from './masonry.ts'
import {galleryFloor,galleryPiers,galleryPoint,jambFraction} from './galleryPlan.ts'
import type {Point} from './types.ts'

type Lod=0|1|2
type Rosette=(f:Face,x:number,y:number,d:number,r:number,lod:Lod)=>void
type Arch=(f:Face,x:number,y:number,w:number,h:number,idx:number,lod:Lod)=>void
const ash=0x88796a,stone=0xc8b599,cream=0xe9ddc7

function cap(b:Batches,p:Point[],y:number,top:boolean,tint:number){
  const f=new Face([0,0],[1,0],b)
  const [a,c,d,e]=p.map(([x,z]):Vertex=>[x,y,z])
  if(top)f.poly(a,c,d,e,tint)
  else f.poly(e,d,c,a,tint)
}

function granite(f:Face,y:number,front:boolean,lod:Lod){
  const w=f.length,m=w/2
  f.panel(m,y-1.84,w,5.97,0,front?0x93655b:0x534744,f.batches.stucco,1.49,.51)
  for(let i=-3;i<7;i++){
    const tint=[0xb18676,0xb78877,0xa6796c,0xb48172][(i+4)%4]
    const h=y+i*.536
    f.box(m,h,w,.518,.031,.051,front?tint:0x795c52)
    if(!lod){
      f.panel(m,h+.014,w,.019,.034,front?0x956e63:0x604942)
      f.panel(m,h+.493,w,.014,.034,front?0xcf9981:0x9a8275)
    }
  }
  f.box(m,y-.24,w,.39,.054,.073,0x75554d)
  f.box(m,y+3.67,w,.105,.084,.104,ash)
  f.box(m,y+3.776,w,.203,.153,.18,front?stone:0x76665d)
  f.box(m,y+3.98,w,.16,.193,.21,front?cream:0x938376)
}

function reveal(f:Face,y:number,lod:Lod){
  const w=f.length,m=w/2
  f.panel(m,y-1.95,w,6.1,.018,0x544947,f.batches.stucco,1.6,.38)
  for(const v of [-.1,.29,3.73,3.95])f.box(m,y+v,w,.107,.075,.1,0x665047)
  if(lod===2)return
  for(const u of [.16,w-.16])f.box(u,y-.25,.32,3.97,.075,.09,0x976e60)
  for(let i=1;i<7;i++){
    f.panel(m,y+i*.535,w,.022,.081,0x382d2b)
    for(const u of [.16,w-.16])f.panel(u,y+i*.535+.021,.32,.012,.081,0xc49784)
  }
  // The side wall sits in reflected light. Recess the service hardware
  // inside the jamb line so the walking envelope stays clear.
  if(lod===0){
    f.box(w*.69,y+1.05,.38,.66,.064,.07,0x56544d)
    f.box(w*.69,y+1.08,.346,.604,.073,.041,0x8c8879)
    f.box(w*.69+.09,y+1.34,.045,.071,.095,.036,0x282622)
    f.box(w*.69,y+1.71,.031,2.19,.055,.045,0x4a4740)
  }
}

function cornice(f:Face,y:number,back:boolean){
  const m=f.length/2
  for(const [h,t,d,c] of [[4.08,.16,.09,ash],[4.24,.32,.21,stone],[4.56,.089,.26,cream],
    [4.67,.31,.099,stone],[4.98,.11,.21,cream],[5.09,.09,.16,ash],[8.29,.145,.154,stone],
    [11.66,.105,.223,ash],[11.77,.25,.27,cream],[12.02,.135,.16,stone],
    [18.43,.15,.167,ash],[18.58,.28,.22,stone],[18.86,.21,.34,cream],[19.07,.09,.38,0x8c7b6c]]){
    if(back&&h>5&&h<11)continue
    f.box(m,y+h,f.length+.081,t,d,d+.08,c,true)
  }
}

export function gallery(b:Batches,y:number,lod:Lod,arch:Arch,flower:Rosette){
  const [a,c,d,e]=galleryFloor
  const front=new Face(a,c,b),rear=new Face(d,e,b)
  // The side boundaries converge in plan. Extruding a rectangular bridge
  // here cuts through the tower windows and closes the exit to the yard.
  for(const [i,p] of galleryPiers.entries()){
    const [l,r,u,v]=p
    granite(new Face(l,r,b),y,true,lod)
    granite(new Face(u,v,b),y,false,lod)
    reveal(i?new Face(v,l,b):new Face(r,u,b),y,lod)
    cap(b,p,y+4.14,true,stone)
  }
  cap(b,galleryFloor,y+4.106,false,0x67564e)
  cap(b,galleryFloor,y+19.155,true,0x74675b)
  for(const f of [front,rear]){
    f.panel(f.length/2,y+4.1,f.length,15.05,0,f===front?0xe0d1ba:0xafa18e,b.stucco,2.4,.78)
    cornice(f,y,f===rear)
  }
  for(const [p,q] of [[c,d],[e,a]]){
    const edge=new Face(p,q,b)
    edge.panel(edge.length/2,y+4.1,edge.length,15.05,-.06,stone)
  }
  for(let i=0;i<7;i++){
    const t=(i+.16)/7,f=new Face(galleryPoint(jambFraction,t),galleryPoint(1-jambFraction,t),b)
    f.box(f.length/2,y+4.046,f.length+.11,.082,.033,.108,i?0x62544d:0x8c786b,true)
    if(lod===0&&i===3){
      f.box(f.length/2,y+3.997,.89,.059,.117,.233,0x52493d,true)
      f.box(f.length/2,y+3.965,.78,.036,.099,.192,0xcabc9b,true)
    }
  }
  const f=front,m=f.length/2
  for(const side of [-1,1]){
    const x=m+side*1.588
    for(const j of [0,1,2,3]){
      const h=y+5.46+j*3.298
      if(j<2)arch(f,x,h,2.23,1.39,4+j,lod)
      else{
        f.roomWindow(x,h,2.27,1.84,.078,4+j)
        f.box(x,h+1.84,2.42,.126,.13,.15,stone)
        if(lod!==2){
          f.box(x,h, .056,1.85,.102,.075,cream)
          f.box(x,h+1.33,2.27,.063,.102,.075,cream)
          for(const sign of [-1,1])f.box(x+sign*1.16,h,.103,1.87,.128,.16,cream)
        }
      }
      f.box(x,h-.14,2.68,.124,.204,.24,cream)
      if(lod!==2&&j<2){
        f.box(x,h,.064,1.41,.123,.094,cream)
        for(let k=-2;k<=2;k++)f.box(x+k*.523,h-.216,.331,.064,.148,.17,ash)
      }
      const u=rear.length/2+side*1.26
      rear.roomWindow(u,h+.08,1.48,1.94,.065,3+j)
      rear.box(u,h-.027,1.71,.11,.167,.192,0xbdb39a)
    }
  }
  if(lod!==2){
    for(let i=-6;i<=6;i++)flower(f,m+i*.41,y+4.805,.121,.128,lod)
    for(let j=0;j<2;j++)for(let i=0;i<3;i++)flower(f,m,y+5.804+j*3.298+i*.952,.113,.276,lod)
  }
}
