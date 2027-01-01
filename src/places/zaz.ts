import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {hall,office} from './scenery/zazPlan.ts'

const trim=0xdedfdc,grey=0xc4c7ca,base=0x81858b,steel=0x25272b,glass=0x758393

function windowBay(f:Face,x:number,y:number,w:number,h:number,lod:number){
  f.panel(x,y,w,h,.062,steel)
  f.pane(x,y+.1,w-.21,h-.2,.083,5,glass)
  if(lod===2)return
  f.box(x,y-.11,w+.3,.13,.22,.24,base)
  if(lod)return
  for(const u of [-.25,0,.25])f.panel(x+u*w,y,.048,h,.1,steel)
  for(let v=1;v<h-.1;v++)f.panel(x,y+v,w,.055,.115,steel)
}

const shell:BuildingHooks['shell']=({building,b,ring,top:eave,bottom,lod,cap,roof})=>{
  const works=building.id===hall
  if(ring.length!==(works?4:8))return false
  // The walkable roof of a single-storey industrial shed has a 20 cm
  // cap in roofTop, 6 cm more than the common wall allowance.
  const top=eave+(works?.06:0)
  cap(b,ring,top,roof)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
    const sill=top-(works?12.6:10.95)
    f.panel(m,bottom,w,top-bottom,0,works?grey:0xc1c9d1)
    f.panel(m,bottom,w,sill-bottom,.03,base)
    f.box(m,top-.28,w,.28,.24,.25,trim)
    if(works&&a===building.p[0]){
      // Eight tall lights between the lower, mostly blind wings.
      const bay=w/16
      for(let j=0;j<16;j++){
        const x=(j+.5)*bay,raised=j>=4&&j<12
        if(!raised){
          f.panel(x,top-4.3,bay,4,.042,0x92969a)
          if(j<2||j>=12)f.panel(x,sill+1,bay-.58,6.05,.052,0xa8aaab)
        }
        f.box(x-bay/2,sill,.49,raised||j===12?12.5:8.2,.27,.29,trim)
        if(j>=2&&j<12)windowBay(f,x,sill+1.14,2.53,6.18,lod)
        if(j>=5&&j<11)windowBay(f,x,sill+7.64,2.53,3.89,lod)
        if(raised)f.box(x,top-.85,bay,.23,.2,.24,trim)
      }
      f.box(m,sill+7.38,w,.16,.23,.25,trim)
      f.box(m,sill-.12,w,.19,.28,.29,base)
    }else if(works){
      if(lod===2)continue
      const n=Math.round(w/7)
      for(let j=0;j<n;j++)windowBay(f,(j+.5)*w/n,top-4.5,w/n-.64,2.5,1)
    }else{
      const n=Math.floor(w/4.2)
      for(let j=0;j<n;j++)for(let k=0;k<3;k++){
        const x=(j+.5)*w/n,y=sill+.91+k*3.39
        f.pane(x,y,1.5,1.94,.08,5,glass)
        if(!lod)f.panel(x,y,.068,1.94,.104,trim)
      }
      if(w>8)for(const t of [.04,.96])f.box(t*w,sill,.6,10.68,.19,.2,trim)
    }
  }
  return true
}

export const place:Place={name:'zaz',buildings:[[hall,{shell}],[office,{shell}]]}
