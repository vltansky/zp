import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {fascia,plaque,type Institution} from '../institutionPlan.ts'
import {Face} from '../masonry.ts'
import type {Point} from '../types.ts'
import {administration,stair} from './entrances/zavodskyiAdministration.ts'
import type {Place} from './place.ts'

const tile=0xd9cfb9,frame=0xebe8df,rail=0x32383d,stone=0x928e85,roof=0x706e6b
const depth=stair.landing+stair.count*tread

function porch(f:Face,h:number,i:Institution,lod:number){
  const x=f.length*stair.center
  for(let k=0;k<stair.count;k++){
    const d=stair.landing+tread*k
    f.box(x,h-k*riser-1.25,stair.width,1.25,d,k?tread:d,stone)
    if(lod===0)f.box(x,h-k*riser-.035,stair.width,.035,d+.014,.05,0xbdb7ac)
  }
  for(const side of [-1,1]){
    const u=x+side*stair.width/2
    f.box(u,h+.88,.07,.06,stair.landing,stair.landing,rail)
    for(const d of [.15,stair.landing,depth]){
      const y=h-Math.max(0,d-stair.landing)*riser/tread
      f.box(u,y-.05,.065,.97,d,.07,rail)
    }
    const near=h+.94,far=near-riser*stair.count
    f.poly([u-.035,near,stair.landing],[u+.035,near,stair.landing],[u+.035,far,depth],[u-.035,far,depth],rail)
    for(const a of [-.035,.035]){
      f.poly([u+a,near,stair.landing],[u+a,far,depth],[u+a,far-.06,depth],[u+a,near-.06,stair.landing],rail)
    }
  }
  f.pane(x,h,4.2,3.08,.045,4,0xbccacc)
  for(let k=-3;k<=3;k++)f.box(x+k*.69,h,.075,3.08,.095,.06,frame)
  f.box(x,h+2.18,4.2,.09,.1,.07,frame)
  for(const side of [-1,1])f.box(x+side*1.035,h,1.38,.54,.1,.06,frame)
  f.box(x,h+3.08,6.3,.42,2.45,2.48,0x30383c,true)
  if(lod===2)return
  // Standard municipal lettering. The two later photographs disagree on signage.
  f.text(fascia(i),x,h+3.15,.28,2.47,0xf2ead3)
  f.box(x-2.56,h+1.23,.78,.53,.055,.06,0x234881)
  if(!lod)plaque(i).forEach((s,k)=>f.text(s,x-2.56,h+1.62-k*.098,.05,.07,0xe7d8a1))
}

// Four-storey street block and the lower hall in the return of the L.
// The two roof caps meet on the continuation of the rear wall.
export const place:Place={name:'zavodskyi-administration',buildings:[[administration,{shell({building,b,bottom,y,top,elevation,cap,lod}){
  const p=building.p
  if(p.length!==6)return false
  const [a,c,d,e,g,j]=p
  const u=d[0]-e[0],v=d[1]-e[1],dx=j[0]-a[0],dz=j[1]-a[1]
  const t=((e[0]-a[0])*v-(e[1]-a[1])*u)/(dx*v-dz*u)
  const join:Point=[a[0]+t*dx,a[1]+t*dz],hall=top-3.5
  cap(b,[join,d,c,a],top,roof)
  cap(b,[j,g,e,join],hall,roof)
  const rear=new Face(join,e,b),outline=[...p,join]
  rear.panel(rear.length/2,hall,rear.length,top-hall,0,tile,b.brick)
  for(const [k,start] of outline.entries()){
    const f=new Face(outline[(k+1)%outline.length],start,b),w=f.length
    const wing=k>=3&&k<=5,h=wing?hall:top,brick=wing||k===2
    f.panel(w/2,bottom,w,y+1.24-bottom,0,stone,b.basement)
    f.panel(w/2,y+1.24,w,h-y-1.24,0,tile,brick?b.brick:b.stucco)
    // Square facing tiles on the street block. One strip per joint at close range.
    if(!brick&&lod===0){
      for(let x=.22;x<w;x+=.22)f.panel(x,y+1.24,.008,h-y-1.24,.006,0xafa795)
      for(let z=y+1.46;z<h;z+=.22)f.panel(w/2,z,w,.008,.008,0xafa795)
    }
    f.box(w/2,h-.18,w+.16,.2,.18,.22,stone)
    const n=k===0?16:k===1||k===6?3:Math.floor(w/3.4)
    for(let col=0;col<n;col++){
      const x=(col+.5)*w/n
      if(k===0&&Math.abs(x-w/2)<3)continue
      const rows=wing?1:4
      for(let row=0;row<rows;row++){
        const sill=y+1.75+row*3.5
        f.roomWindow(x,sill,1.91,1.94,.036,(row*3+col)%12,0xd8dadd)
        if(lod===0)f.box(x,sill-.07,2.04,.075,.16,.18,frame)
      }
    }
    if(wing&&k!==4){
      const span=w*.76
      f.pane(w/2,y+4.45,span,5.32,.04,7,0x939eab)
      for(let m=0;m<=14;m++)f.box(w/2+span*(m/14-.5),y+4.45,.07,5.32,.1,.08,rail)
      f.box(w/2,y+7.11,span,.08,.1,.08,rail)
    }
    if(k===0){
      const x=w*stair.center
      const floor=floorAboveStairToe(f.x+f.u*x,f.z+f.v*x,f.u,f.v,elevation,stair)
      for(let row=1;row<4;row++)f.roomWindow(x,y+1.75+row*3.5,4.2,2.32,.04,7,0xc2cacc)
      porch(f,floor,{kind:'civic',main:true,name:building.name},lod)
    }
  }
  return true
}}]]}
