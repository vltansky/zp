import {markDoor} from '../doorways.ts'
import {storefront} from '../facades.ts'
import {roofline} from '../roofline.ts'
import {bank57} from './scenery/symchycha57.ts'
import {Face} from '../masonry.ts'
import {shopfronts,type Frontage} from '../storefronts.ts'
import type {Place} from './place.ts'

const stone=0xdedcd6,shade=0xb3b1aa,plinth=0x675c55

// Nested half circles above each opening, with a projecting moulding at
// the spring line. Estimate the interval from the two adjoining doors.
function arch(f:Face,x:number,h:number,lod:number,entry?:Frontage){
  const y=h+2.54,n=lod===2?6:12
  f.panel(x,h,3.3,2.54,.018,stone)
  for(const [r,d,tint] of [[1.61,.025,shade],[1.54,.043,stone],[1.36,.053,shade],[1.31,.067,stone],[1.06,.081,entry?stone:0x6c878b]]){
    for(let k=0;k<n;k++){
      const p=(j:number):[number,number,number]=>[x+r*Math.cos(j*Math.PI/n),y+r*Math.sin(j*Math.PI/n),d]
      f.poly([x,y,d],p(k),p(k+1),[x,y,d],tint)
    }
  }
  f.box(x+1.65,h,.49,2.54,.17,.18,stone)
  f.box(x+1.65,y-.15,.67,.16,.2,.22,shade)
  f.box(x+1.65,y,.86,.12,.27,.28,stone)
  if(entry){
    storefront(f,entry,h,bank57,3.09,lod===0)
  }else{
    f.pane(x,h+.45,2.1,2.09,.091,3,0x92a8ac)
    for(const s of [-1,1])f.panel(x+s*.62,h+.45,.072,2.09,.105,stone)
    f.panel(x,h+2.47,2.11,.08,.114,stone)
    f.box(x,h+.33,2.29,.12,.19,.21,stone)
  }
}

export const place:Place={name:'symchycha-57',buildings:[[bank57,{facade({b,building,ring,elevation,bottom,y,top,lod}){
  const p=building.p,entries=shopfronts.get(building)?.get(p[3])
  if(ring.length!==4||entries?.length!==2)return false
  const [bank,pharmacy]=entries.slice().sort((a,b)=>a.center-b.center)
  if(bank.name!=='ПриватБанк'||pharmacy.name!=='Аптека')return false
  roofline(b,building,ring,top,0xa29d90)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length,x=w/2,front=a===p[3],yard=a===p[1]
    const grade=(u:number)=>elevation(f.x+u*f.u,f.z+u*f.v)
    f.panel(x,bottom,w,top-bottom,0,0xa48b78,b.brick)
    f.panel(x,bottom,w,y+.41-bottom,.008,plinth,b.basement)
    f.box(x,top-.32,w+.27,.33,.23,.24,stone)
    const n=front||yard?9:3
    for(let j=0;j<n;j++){
      const u=w*(j+.5)/n
      f.roomWindow(u,y+4.62,1.58,1.84,.035,(j+i)%12,stone)
      f.box(u,y+4.55,1.8,.084,.17,.18,stone)
      if(!front&&!(yard&&j===4))f.roomWindow(u,y+1.04,1.58,1.84,.035,j,stone)
    }
    if(front){
      const h=grade(bank.center)
      f.box(bank.center-4.5*3.3,h,.49,2.54,.17,.18,stone)
      for(let k=-4;k<=4;k++){
        const u=bank.center+k*3.3
        arch(f,u,grade(u),lod,k===0?bank:k===1?pharmacy:undefined)
      }
    }
    if(yard){
      const h=grade(x)
      markDoor(f,'stair',x,h)
      f.panel(x,h,1.45,2.32,.047,0x464545)
      f.box(x,h+2.4,2.23,.11,1.24,1.27,plinth,true)
    }
  }
  return true
}}]]}
