import {shopMark} from '../chains.ts'
import {markDoor} from '../doorways.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face} from '../masonry.ts'
import {interiors} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {schedule} from '../shopHours.ts'
import {shopDoor,shopfronts} from '../storefronts.ts'
import type {Elevation,Point} from '../types.ts'
import {stair} from './entrances/ladozkaAtb.ts'
import type {Place} from './place.ts'
import {atb,tenant} from './scenery/ladozkaAtb.ts'

const blue=0x1552a0,trim=0x133864,siding=0xefd28b,plinth=0x77746b,steel=0x575952

function service(f:Face,elevation:Elevation,band:number,lod:number){
  const x=f.length*stair.center,h=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,elevation,stair)
  const shutter=f.length-2.72,g=elevation(f.x+shutter*f.u,f.z+shutter*f.v)
  f.panel(shutter,g-.15,3.52,band-g+.13,.045,trim)
  f.panel(shutter,g-.13,3.36,band-g-.24,.06,blue)
  if(!lod)for(let y=g+.2;y<band-.4;y+=.19)f.panel(shutter,y,3.36,.014,.07,0x194587)
  f.panel(x,h,1.17,2.15,.045,trim)
  f.panel(x,h+.04,1.05,2.02,.06,blue)
  for(let j=0;j<stair.count;j++){
    const y=h-j*riser,d=stair.landing+j*tread
    f.box(x,y-1,stair.width,1,d,j?tread:d,plinth)
    for(const side of [-1,1]){
      const s=x+side*stair.width/2
      f.box(s,y,.05,.86,d,.05,steel,true)
      if(!j)f.box(s,y+.84,.07,.07,d,d,steel,true)
      else for(const side of [-1,1]){
        const a=s+side*.034,l=d-tread,r=d
        f.poly([a,y+.84,r],[a,y+.84+riser,l],[a,y+.91+riser,l],[a,y+.91,r],steel)
        f.poly([a,y+.91,r],[a,y+.91+riser,l],[a,y+.84+riser,l],[a,y+.84,r],steel)
      }
    }
  }
}

// Intersect the offset lines at the two chamfers so the blue fascia
// follows the stepped footprint without a gap at either end.
function cornice(f:Face,p:Point[],edge:number,y:number,top:number,lod:number){
  const outset=(i:number)=>i===1||i===10?.21:i===9?1.78:1.03
  const d=outset(edge),w=f.length
  function joint(i:number){
    if(i<1||i>10)return 0
    const [x,z]=p[i+1],[a,b]=p[i],length=Math.hypot(a-x,b-z)
    const u=(a-x)/length,v=(b-z)/length
    return (outset(i)-d*(f.u*u+f.v*v))/(f.v*u-f.u*v)
  }
  const l=joint(edge+1),r=w+joint(edge-1)
  f.poly([l,top,d],[r,top,d],[w,top,0],[0,top,0],blue)
  f.poly([0,y,0],[w,y,0],[r,y,d],[l,y,d],0xd7d5cb)
  f.panel((l+r)/2,y,r-l,top-y,d,blue)
  f.panel((l+r)/2,y,r-l,.055,d+.01,trim)
  if(!lod)for(let s=l+.36;s<r;s+=.52)f.panel(s,y,.016,top-y,d+.015,trim)
  return d
}

export const place:Place={name:'ladozka-atb',buildings:[[atb,{facade({building,b,ring,top,bottom,elevation,lod}){
  const p=building.p
  if(p.length!==12)return false
  const shop=shopfronts.get(building)?.get(p[10])?.find(s=>'node' in s.source&&s.source.node===tenant)
  const band=top-.91
  for(const [i,a] of ring.entries()){
    const edge=p.indexOf(a)-1
    if(edge<1||edge>10)continue
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
    const grade=(s:number)=>elevation(f.x+f.u*s,f.z+f.v*s)
    const base=grade(m)+.83
    f.panel(m,bottom,w,top-bottom,0,siding)
    f.panel(m,bottom,w,base-bottom,.021,plinth,b.basement)
    if(lod<2){
      for(let s=.25;s<w;s+=.20)f.panel(s,base,.028,band-base,.016,0xc3a676)
      for(let y=base-.17;y>bottom;y-=.17)f.panel(m,y,w,.018,.03,steel)
    }
    const depth=cornice(f,p,edge,band,top,lod)
    if(edge===9&&shop){
      const x=shopDoor(shop),g=grade(x),row=schedule('supermarket',0,false)
      f.panel(x,g,3.95,2.96,.04,blue)
      for(const dx of [-1.41,-.47,.47,1.41])
        displayGlass(f,x+dx,g+.08,.89,2.72,interiors.indexOf('market'),undefined,false,.07,row)
      f.box(x,band-.23,2.44,2.1,depth+.08,.13,blue,true)
      shopMark(f,'atb',x,band-.16,2.35,1.96,depth+.1)
      if(!lod){
        for(const dx of [-.13,.13])f.box(x+dx,g+.86,.04,.47,.16,.12,steel,true)
        markDoor(f,'shop',x,g,{name:'АТБ',row,span:[-.94,.94]})
      }
    }
    if(edge===2)service(f,elevation,band,lod)
    // Keep the rectangular street-side frames without advertisements.
    const panels=edge===4?[4.75,14.05]:edge===2?[4.8,11.1]:[]
    for(const x of panels){
      const span=edge===4?8.8:5.8
      for(const y of [base-.07,band-.26])f.box(x,y,span,.08,.17,.20,steel)
      for(const side of [-1,1])f.box(x+side*(span-.07)/2,base,.07,band-base-.25,.16,.19,steel)
      if(lod<2)f.box(x,top-.04,.46,.2,depth+.15,.23,steel,true)
    }
    if(edge===1&&lod<2)for(let j=0;j<3;j++){
      const x=1.1+j*1.12
      f.box(x,band-.89,1,.67,.45,.48,0xd2cec6)
      f.panel(x,band-.8,.79,.49,.47,0x8b8985)
    }
    if(edge===4||edge===2){
      const x=edge===4?w-1.05:16.2
      f.box(x,band-.99,.94,.62,.47,.5,0xdddacf)
      if(!lod)for(let j=-3;j<=3;j++)f.panel(x+j*.107,band-.9,.048,.45,.49,steel)
    }
  }
  return true
}}]]}
