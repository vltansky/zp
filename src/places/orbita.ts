import {floorAboveStairToe} from '../entrances.ts'
import {steps} from '../facades.ts'
import {Face} from '../masonry.ts'
import {culture,foyer,pool,sealed} from './entrances/orbita.ts'
import type {BuildingHooks,Place} from './place.ts'

// See docs/places/orbita.md. Both photographs look across edge 1.
// The pool's street wall follows the tram line uphill towards its far end.
const trim=0x645f58,tile=0xd1c3ac,brick=0xb18d72

function ribbons(f:Face,y:number,lod:number,front:boolean){
  const w=f.length,start=front?3:1.6,end=w-(front?7:1.6)
  const n=front?8:4,pitch=(end-start)/n
  for(const sill of [y+4.65,y+7.52]){
    f.panel((start+end)/2,sill,end-start,1.56,.035,0x453e37)
    for(let i=0;i<n;i++){
      const x=start+(i+.5)*pitch
      f.pane(x,sill+.05,pitch-.92,1.46,.05,i,0x829699)
      if(lod<2){
        for(let j=-2;j<=2;j++)f.panel(x+j*(pitch-.92)/4,sill,.065,1.55,.075,0xd1c7b5)
        f.box(x,sill-.09,pitch-.72,.1,.19,.2,tile)
      }
    }
  }
}

function hall(f:Face,floor:number,top:number,bottom:number,lod:number){
  const at=sealed.center*f.length,pitch=5.65,lintel=floor+2.75
  steps(f,pool,floor,0x918879)
  for(let i=-4;i<=4;i++){
    const x=at+i*pitch,w=pitch-.52
    f.panel(x,bottom,w,lintel-bottom,.025,0x936e60,f.batches.stucco)
    const sill=i===0?floor:floor+.44
    f.panel(x,sill,w-(i===0?.36:1.2),lintel-sill-.28,.05,0x803f2c)
    // Empty lower lights. Only fragments of the upper glazing survive.
    f.panel(x,lintel+.36,w,top-lintel-.8,.04,0x252522)
    for(let j=-1;j<=1;j++){
      const mid=x+j*w/3
      f.panel(mid,top-2.84,w/3-.08,2.38,.06,0x777b78)
      if((i+j)%3!==0){
        const h=.55+((i+5)*7+j*3)%5*.28
        f.poly([mid-.7,top-2.85,.07],[mid+.58,top-2.85,.07],[mid+.26,top-2.6+h*.6,.07],[mid-.22,top-2.85+h,.07],0x292928)
      }
      if(lod<2)f.panel(mid-w/6,lintel+.36,.075,top-lintel-.8,.085,trim)
    }
    if(lod<2)f.box(x+w/2+.25,lintel+.32,.46,top-lintel-.62,.17,.18,0x918773)
  }
}

const shell:BuildingHooks['shell']=({building,b,ring,bottom,y,top,lod,cap,elevation})=>{
  const {id,p}=building,dk=id===culture,s=dk?foyer:sealed
  const entry=new Face(p[s.edge+1],p[s.edge],b),at=entry.length*s.center
  const floor=floorAboveStairToe(entry.x+at*entry.u,entry.z+at*entry.v,entry.u,entry.v,elevation,s)
  for(let i=0;i<p.length;i++){
    const f=new Face(p[(i+1)%p.length],p[i],b),w=f.length,c=w/2
    f.panel(c,bottom,w,top-bottom,0,dk?brick:tile,dk?b.brick:b.stucco,3)
    f.box(c,top-.16,w+.14,.16,.15,.2,trim)
    if(!dk){
      if(i===sealed.edge)hall(f,floor,top,bottom,lod)
      else{
        f.panel(c,bottom,w,y+.28-bottom,.02,0x78675b,b.basement)
        if(lod<2)for(let x=3;x<w;x+=3)f.panel(x,y+.28,.035,top-y-.45,.024,0x958a78)
      }
      continue
    }
    f.panel(c,bottom,w,floor-bottom,.02,0x66574d,b.basement)
    f.panel(c,top-2.6,w,2.44,.025,0xd1c9b9,b.brick,3)
    if(i===0||i===foyer.edge)ribbons(f,floor,lod,i===foyer.edge)
    if(i!==foyer.edge)continue
    for(const [width,h] of [[26,.48],[9,.96]]){
      f.box(c,top,width,h,.07,.44,0xd1c9b9,true)
      f.box(c,top+h,width+.08,.1,.14,.56,trim,true)
    }
    steps(f,culture,floor,0xad9e8b)
    f.panel(at,floor,foyer.width,3.25,.035,0xc59f69,b.stucco)
    f.box(at,floor+3.2,foyer.width+.6,.4,2.65,2.72,trim)
    f.panel(at,floor,5.1,3.15,.06,0x362e28)
    for(const side of [-1,1]){
      f.panel(at+side*7,floor+2.5,7,.38,.065,0x443931)
      for(const offset of [.62,1.82]){
        const x=at+side*offset
        f.pane(x,floor+.12,1.09,2.4,.08,offset<1?2:3,0x796957)
        if(lod<2)f.box(x+.38,floor+.86,.05,.48,.16,.09,tile)
      }
    }
  }
  cap(b,ring,top,0x726a61)
  return true
}

export const place:Place={name:'orbita',buildings:[[culture,{shell}],[pool,{shell}]]}
