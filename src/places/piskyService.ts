import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {service} from './scenery/piskyService.ts'

const silver=0xbac0c4,frame=0xe0e1dc,steel=0x596269,navy=0x183757,white=0xf9f8f2

function showroom(f:Face,start:number,y:number,top:number,lod:number){
  const width=f.length-start,m=start+width/2
  const n=Math.round(width/1.68),span=width/n,band=top-5.91
  f.panel(m,y-.2,width,top-y-.45,.06,steel)
  for(let j=0;j<n;j++){
    const x=start+(j+.5)*span
    f.pane(x,y+.17,span-.08,band-y-.26,.12,5+j%2,0x667b83)
    f.pane(x,band+.81,span-.08,top-band-2.13,.12,6+j%2,0x435870)
    if(!lod)f.box(x-span/2,y,.095,top-y-1.14,.16,.1,frame)
  }
  f.box(m,band,width,.77,.23,.19,silver)
  f.box(m,top-1.3,width,1.19,.32,.31,silver)
  f.box(m,top-.27,width+.37,.27,1.51,1.56,steel)
  f.box(m,top-.22,width+.4,.22,1.54,.09,frame)
}

function doors(f:Face,x:number,y:number,w:number,h:number,lod:number){
  f.panel(x,y,w,h,.2,steel)
  for(const s of [-1,1])f.pane(x+s*w/4,y+.12,w/2-.1,h-.22,.23,5,0x2b4353)
  if(lod)return
  markDoor(f,'door',x,y)
  for(const k of [-1,0,1])f.box(x+k*w/2,y,.08,h,.27,.09,frame)
  f.box(x,y+h-.58,w,.08,.27,.09,frame)
  for(const s of [-1,1])f.box(x+s*.15,y+.86,.04,.57,.34,.11,frame)
}

// The two August views place the service panel left of the glass corner.
// Keep the unreadable banners out of the lettering.
export const place:Place={name:'pisky-service',buildings:[[service,{shell({building,ring,b,bottom,top,elevation,cap,lod}){
  if(ring.length!==6||ring[0]!==building.p[0])return false
  cap(b,ring,top,steel)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
    const grade=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
    f.panel(m,bottom,w,top-bottom,0,silver)
    f.panel(m,bottom,w,grade(m)+.27-bottom,.02,steel,b.basement)
    if(i!==3&&i!==4)continue
    if(i===4){
      showroom(f,0,grade(m),top,lod)
      continue
    }
    const join=32
    if(lod<2){
      for(let j=1;j<8;j++)f.panel(join/2,top-j*1.33,join,.026,.022,0x82898c)
      for(let j=1;j<20;j++)f.panel(join*j/20,bottom,.026,top-bottom,.025,0x82898c)
    }
    showroom(f,join,grade(45.5),top,lod)
    doors(f,12.1,grade(12.1),1.51,2.24,lod)
    doors(f,45.5,grade(45.5),2.15,2.95,lod)
    const y=top-5.23
    f.panel(22.5,y,14.7,3.19,.11,navy)
    f.panel(16.73,y+.09,2.97,3.01,.15,white)
    f.panel(40.8,top-5.91,17.6,.72,.27,0x255895)
    f.panel(38.63,top-2.31,5.68,.99,.29,0x15263b)
    if(lod===2)continue
    f.text('BOSCH',16.73,y+1.88,.86,.17,0xba1925)
    f.text('SERVICE',16.73,y+1.19,.58,.17,navy)
    f.text('АВТО СЕРВІС',24,y+.71,1.83,.16,white)
    f.text('SSANGYONG',38.63,top-2.24,.82,.34,white)
  }
  return true
}}]]}
