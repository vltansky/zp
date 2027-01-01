import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {domeCross,domeProfile,halfDisc,tangent,turned,type Axis} from '../turnedForms.ts'
import type {Place} from './place.ts'

// Proportions from the two west views in docs/places/sanctuary.md.
// The square towers and central drum stand inside the original footprint.
const cream=0xfff1db,rose=0xe89f82,roof=0x433e3d,wood=0x794837,glass=0x423f47
function arch(f:Face,x:number,y:number,r:number,h:number,d:number,color:number,n:number){
  f.panel(x,y,r*2,h,d,color)
  halfDisc(f,x,y+h,r,d,color,n)
}

function lantern(f:Face,axis:Axis,y:number,r:number,n:number){
  turned(f,axis,[[r,y],[r,y+1.72]],n,cream)
  if(n>8)for(let i=0;i<8;i++){
    const side=tangent(f,axis,r,i*Math.PI/4)
    arch(side,0,y+.16,.21,1.1,.015,glass,4)
  }
}

function tower(f:Face,x:number,y:number,n:number){
  const axis:Axis=[x,-2.62]
  f.box(x,y+7,5.12,6.96,-.06,5.12,cream,true)
  f.box(x,y+8.67,5.35,.36,.055,5.35,rose,true)
  f.box(x,y+13.82,5.3,.21,.03,5.3,rose,true)
  f.box(x,y+14,4.12,1.55,-.56,4.12,cream,true)
  f.box(x,y+15.48,4.28,.17,-.48,4.28,rose,true)
  for(let i=0;i<4;i++){
    const wall=tangent(f,axis,2.56,i*Math.PI/2)
    for(const side of [-1,1])wall.panel(side*2.19,y+9.03,.74,4.79,.016,rose)
    arch(wall,0,y+9.21,1.15,2.72,.03,rose,n/2)
    arch(wall,0,y+9.21,.88,2.72,.048,wood,n/2)
    if(n>12)for(let j=0;j<8;j++)wall.panel(0,y+9.38+j*.33,1.7,.08,.066,0x42291e)
  }
  lantern(f,axis,y+15.64,1.41,n)
  turned(f,axis,[[1.38,y+17.36],[1.84,y+18.1],[1.67,y+18.8],[.68,y+19.67],
    [.63,y+20.48],[.87,y+20.95],[.78,y+21.39],[.1,y+22.06],[0,y+22.06]],n,roof)
  domeCross(f,axis,y+22,y+23.82,n,0xb5a18a)
}

export const place:Place={name:'sanctuary',buildings:[[283632961,{
  shell({building,ring,b,bottom,elevation,cap,lod}){
    const p=building.p
    if(p.length!==8||ring[0]!==p[7])return false
    const f=new Face(p[1],p[0],b),x=f.length/2,n=[20,12,8][lod]
    const y=elevation(f.x+x*f.u,f.z+x*f.v),eave=y+7.25
    cap(b,ring,eave,roof)
    for(const [i,a] of ring.entries()){
      const side=new Face(a,ring[(i+1)%ring.length],b),w=side.length
      side.panel(w/2,bottom,w,eave-bottom,0,cream)
      side.panel(w/2,eave-.42,w,.42,.02,rose)
      if(a===p[1]||w<6)continue
      const bays=Math.floor(w/4.5)
      for(let k=0;k<bays;k++)arch(side,(k+.5)*w/bays,y+2.44,.64,2.38,.03,glass,n/2)
    }
    for(const sign of [-1,1]){
      const at=x+sign*(x-2.62)
      tower(f,at,y,n)
      arch(f,x+sign*6.24,y+2.08,.32,.34,.03,glass,5)
      for(let j=0;j<7;j++)f.panel(x+sign*(x-.54),y+.28+j*.82,1.08,.65,.022,rose)
    }
    // Low triangular pediment between the two towers.
    const left=x-5.24,right=x+5.24,peak=eave+2.6
    f.poly([left,eave-.58,.05],[right,eave-.58,.05],[x,peak,.05],[x,peak,.05],cream)
    f.poly([right,eave,-5.26],[left,eave,-5.26],[x,peak,-5.26],[x,peak,-5.26],cream)
    for(const edge of [left,right]){
      const a=Math.min(x,edge),c=Math.max(x,edge)
      const h=a===x?peak:eave,k=c===x?peak:eave
      f.poly([a,h-.36,.08],[c,k-.36,.08],[c,k,.08],[a,h,.08],rose)
      f.poly([a,h,.08],[c,k,.08],[c,k,-5.26],[a,h,-5.26],roof)
    }
    arch(f,x,y-.24,3.52,3,.09,rose,n)
    arch(f,x,y-.24,2.87,3,.115,0xf1bda0,n)
    arch(f,x,y-.24,2.18,3,.14,wood,n)
    f.panel(x,y,.064,2.72,.155,0x49342b)
    f.panel(x,y+2.72,4.36,.09,.155,0x49342b)
    if(!lod)markDoor(f,'door',x,y,{name:'Санктуарій Бога Отця Милосердного'})
    const axis:Axis=[x,-19.5],base=y+12.25
    turned(f,axis,[[7,eave],[7,base]],n,cream)
    turned(f,axis,[[7,base-.32],[7.19,base-.32],[7.19,base],[7,base]],n,rose)
    for(let i=0;i<8;i++)arch(tangent(f,axis,7,i*Math.PI/4),0,eave+.85,.65,2.37,.022,glass,n/2)
    turned(f,axis,domeProfile(7,base,6.38,n/2,1.24),n,roof)
    lantern(f,axis,y+18.63,1.24,n)
    turned(f,axis,domeProfile(1.24,y+20.35,1.22,n/2),n,roof)
    domeCross(f,axis,y+21.5,y+23.2,n,0xb5a18a)
    return true
  }
}]]}
