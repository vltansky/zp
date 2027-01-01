import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {svitlaStair} from './entrances/svitlaFuel.ts'
import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {bratska,khortytske,peremohy,peremohyBoard,peremohyClearance,peremohyOutline,
  portova,portovaClearance,portovaOutline,preobrazhenskoho,priceBoard} from './scenery/forecourtOffices.ts'

const yellow=0xf1c030
const red=0xc03627,blue=0x2b508b,white=0xe0e3e1,frame=0x475358

// The two August views show a yellow fan in a white field. The fuel
// prices are too small to read, so their rows carry no figures.
function emblem(f:Face,x:number,y:number,d:number,size:number){
  f.panel(x,y-size*.54,size*1.25,size*1.08,d,white)
  for(const [tone,r] of [[red,size*.5],[yellow,size*.4]]){
    for(let j=0;j<8;j++){
      const base=y-.34*size,left=Math.PI*(j+(tone===red?0:.08))/8,right=Math.PI*(j+1-(tone===red?0:.08))/8
      const z=d+(tone===red?.012:.024)
      f.poly([x,base,z],[x,base,z],
        [x+r*Math.cos(left),y+r*Math.sin(left),z],[x+r*Math.cos(right),y+r*Math.sin(right),z],tone)
    }
  }
}

// Cashier panes face the pumps. The available photographs do not resolve
// the doors or any secondary retail signs. See docs/places/forecourt-offices.md.
const office:BuildingHooks={facade({building,b,ring,bottom,top,elevation,cap,lod}){
  if(building.levels!==1||building.amenity!=='fuel')return false
  const curved=building.id===peremohy,fan=building.id===portova||curved,round=building.id===bratska
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,x=w/2
    const y=elevation(f.x+f.u*x,f.z+f.v*x)
    f.panel(x,bottom,w,top-bottom,0,white)
    f.panel(x,bottom,w,y-bottom+.36,.019,frame)
    f.box(x,top-.2,w+.04,.2,.06,.085,0x8e979d,true)
    if(!fan)f.panel(x,top-1.25,w,.73,.023,round?blue:red)
    const edge=building.p.indexOf(a)
    const window=curved?edge>=0&&edge<4||edge===6:round?edge>=3&&edge<=10:fan?edge!==1:edge===0
    if(!window)continue
    if(curved){
      f.panel(x,top-1.16,w,.16,.023,red)
      f.panel(x,top-1,w,.45,.023,yellow)
    }
    const sill=y+(curved?.95:.62),h=top-sill-(fan&&!curved?.52:1.35)
    f.panel(x,sill,w-.1,h,.035,frame)
    if(lod<2){
      const count=Math.max(1,Math.round(w/1.5)),step=(w-.18)/count
      for(let j=0;j<count;j++)f.pane(.09+(j+.5)*step,sill+.07,step-.06,h-.14,.055,5,0x799caa)
    }
  }
  if(fan){
    const outline=curved?peremohyOutline:portovaOutline
    const h=elevation(...outline[0])+(curved?peremohyClearance:portovaClearance)
    cap(b,outline,h+1.13,0x8b908b)
    // The soffit faces down into the driving lane.
    const indices=b.plain.indices,n=indices.length
    cap(b,outline,h,white)
    for(let i=n;i<indices.length;i+=3){
      const first=indices[i]
      indices[i]=indices[i+2];indices[i+2]=first
    }
    for(const [i,a] of outline.entries()){
      const f=new Face(outline[(i+1)%outline.length],a,b),x=f.length/2
      f.panel(x,h,f.length,1.13,0,white)
      f.panel(x,h+.03,f.length,.19,.019,red)
      f.panel(x,h+.22,f.length,.52,.019,yellow)
      if(i===(curved?1:5)&&lod<2)emblem(f,curved?f.length-1.7:x,h+.6,.04,1.12)
    }
    const [x,z]=curved?peremohyBoard:priceBoard,grade=elevation(x,z)
    for(const sign of [-1,1]){
      const dx=(curved?.54:.437)*sign,dz=(curved?-.66:-.73)*sign
      const f=new Face([x-dx,z-dz],[x+dx,z+dz],b),mid=f.length/2
      if(sign===1)f.box(mid,grade-.1,f.length,6.72,.275,.55,white,true)
      if(lod<2)emblem(f,mid,grade+5.65,.294,1.38)
      for(let j=0;j<5;j++)f.panel(mid,grade+1.3+j*.7,1.51,.47,.286,j<2?frame:red)
    }
  }
  return true
}}

// The yellow door faces north toward Світла. No legible lettering on
// this wall. The blue cornice and low rust-coloured plinth run round it.
const svitla:BuildingHooks={facade({building,b,ring,bottom,top,elevation,lod}){
  if(building.levels!==1||ring.length!==7)return false
  for(const [i,a] of ring.entries()){
    const next=ring[(i+1)%ring.length],f=new Face(a,next,b),w=f.length,x=w/2
    const y=elevation(f.x+x*f.u,f.z+x*f.v)
    f.panel(x,bottom,w,top-bottom,0,0xe2ded3)
    f.panel(x,bottom,w,y-bottom+.31,.015,0x965448)
    f.box(x,top-.68,w+.08,.68,.085,.14,blue,true)
    if(a!==building.p[svitlaStair.edge+1]||next!==building.p[svitlaStair.edge])continue
    const door=w*svitlaStair.center
    const floor=floorAboveStairToe(f.x+door*f.u,f.z+door*f.v,f.u,f.v,elevation,svitlaStair)
    for(let j=0;j<svitlaStair.count;j++){
      const d=svitlaStair.landing+tread*j
      f.box(door,floor-j*riser-.6,svitlaStair.width,.6,d,j?tread:d,0x898581,true)
    }
    f.panel(door,floor,1.26,2.36,.026,0xc89b38)
    f.panel(door,floor+.07,1.03,2.15,.04,0x9f9988)
    f.panel(w*.25,y+1.54,1.18,.91,.022,frame)
    if(lod<2){
      f.pane(w*.25,y+1.6,1.06,.79,.044,5,0x839596)
      f.panel(w*.25,y+1.98,1.18,.06,.055,white)
      f.panel(w*.25,y+1.54,.06,.91,.056,white)
    }
  }
  return true
}}

export const place:Place={name:'forecourt-offices',buildings:[
  [khortytske,office],[bratska,office],[portova,office],[peremohy,office],[preobrazhenskoho,svitla]
]}
