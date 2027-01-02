import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {annex,depth,hall,piers} from './scenery/pravoberezhnyiMarket.ts'

const cream=0xe4d9c1,joint=0xb7ac97,bronze=0x49433c,lime=0xb5b897
const projection=depth+.31

function ribbon(f:Face,start:number,end:number,y:number,d:number,lod:number){
  const n=Math.round((end-start)/1.46),pitch=(end-start)/n,c=(start+end)/2
  f.panel(c,y,end-start,2.89,d,bronze)
  for(let i=0;i<n;i++){
    const x=start+pitch*(i+.5)
    f.pane(x,y+.06,pitch-.075,2.77,d+.02,4,0x53756c)
    if(lod<2)f.panel(x-pitch/2,y,.055,2.89,d+.05,lime)
  }
  for(const h of [.03,1.04,2.23,2.82])f.panel(c,y+h,end-start,.07,d+.054,lime)
}

const market:BuildingHooks={facade({building,b,ring,bottom,top,lod,elevation}){
  if(building.height!==8.1||ring[0]!==building.p[3])return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length
    f.panel(w/2,bottom-1,w,top-bottom+1,0,cream)
    f.box(w/2,top-.09,w,.09,.07,.08,joint)
    if(i===3){
      // Dark bays between the buttresses along the lane.
      for(let x=2.7;x<w-1;x+=4.15){
        f.panel(x,top-4.4,2.65,2.91,.03,bronze)
        f.box(x-1.77,top-5.26,.64,4.27,.52,.54,joint)
      }
    }
    if(i===1){
      ribbon(f,.15,w-.72,top-4.4,.04,lod)
      if(!lod){
        for(let x=1.4;x<w;x+=1.4)f.panel(x,bottom,.022,top-bottom,.02,joint)
        for(let y=top-.94;y>bottom;y-=.94)f.panel(w/2,y,w,.025,.03,joint)
      }
    }
    if(i!==0)continue
    const soffit=top-5.64,span=37.6
    f.box(span/2,soffit,span,top-soffit,projection,projection+.02,cream,true)
    ribbon(f,.53,span-.61,top-4.4,projection+.02,lod)
    // The high corner returns to the side windows across a narrow
    // recessed strip. No lettering could be read on the upper glass.
    f.panel(span+1.54,soffit,3.08,4.34,.08,0x636652)
    if(!lod){
      for(let x=.58;x<span;x+=1.46){
        f.panel(x,soffit,.024,1.22,projection+.02,joint)
        f.panel(x,top-1.49,.024,1.49,projection+.02,joint)
      }
      for(let x=span+3.1;x<w;x+=1.4)f.panel(x,soffit,.024,top-soffit,.03,joint)
      for(let y=soffit;y<top;y+=.94)f.panel((span+3.1+w)/2,y,w-span-3.1,.025,.04,joint)
    }
    f.panel(w/2,bottom,w,soffit-bottom,.06,bronze)
    for(let j=0;j<30;j++){
      const pitch=w/30,x=pitch*(j+.5),y=elevation(f.x+x*f.u,f.z+x*f.v)
      f.pane(x,y+.04,pitch-.11,soffit-y-.13,.095,4,j%3===1?0x574e42:0x464641)
      f.panel(x,soffit-.62,pitch,.055,.12,0x867059)
      if(!lod)f.panel(x-pitch/2,y-.08,.065,soffit-y+.08,.11,0x766456)
    }
    for(const x of piers){
      f.box(x,bottom,.5,soffit-bottom,depth+.25,.5,0xbe997b,true)
    }
  }
  return true
}}

const low:BuildingHooks={facade({building,b,ring,bottom,top}){
  if(building.height!==4.2)return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b)
    f.panel(f.length/2,bottom-1,f.length,top-bottom+1,0,0xcab686)
    f.box(f.length/2,top-.55,f.length,.55,.1,.12,0x894038)
  }
  return true
}}
export const place:Place={name:'pravoberezhnyi-market',buildings:[[hall,market],[annex,low]]}
