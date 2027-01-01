import {markDoor} from '../doorways.ts'
import {Face,type Vertex} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

// 16 August 2016, docs/places/sahara.md. The club and the adjoining
// two-storey wing share one outline. The seam behind them is estimated.
const pink=0xdec4be,frame=0xe4e0d6,steel=0x5e5655,glass=0x3c5056,roof=0x746f6a

function glazing(f:Face,x:number,y:number,width:number,h:number,count:number,lod:number){
  f.panel(x,y,width,h,.04,steel)
  if(lod===2)return
  const bay=width/count
  for(let j=0;j<count;j++){
    const c=x+bay*(j+.5-count/2)
    f.pane(c,y+.08,bay-.1,h-.16,.068,5,0x718082)
    if(!lod)f.box(c-bay/2,y,.07,h,.13,.07,frame)
  }
  if(!lod){
    f.box(x+width/2,y,.07,h,.13,.07,frame)
    f.box(x,y-.05,width+.18,.09,.19,.2,frame)
  }
}

function entrance(f:Face,g:number,eave:number,lod:number){
  const m=f.length/2,r=5.4,gold=0xffb900
  // Four triangles meeting behind the bevel, with the eaves on the door side.
  const base:Vertex[]=[[m-r,eave,.5],[m+r,eave,.5],[m+r,eave,.5-2*r],[m-r,eave,.5-2*r]]
  const tip:Vertex=[m,eave+3.62,.5-r]
  for(let i=0;i<4;i++)f.poly(base[i],base[(i+1)%4],tip,tip,gold)
  for(const side of [-1,1]){
    const x=m+side*3.51
    glazing(f,x,g+.21,4.29,2.56,4,lod)
    f.box(m+side*1.28,g-.15,.28,eave-g+.15,.28,.35,frame)
    f.box(m+side*5.75,g-.15,.28,eave-g+.15,.28,.35,frame)
  }
  f.panel(m,g-.08,2.35,2.99,.08,glass)
  if(!lod){
    markDoor(f,'door',m,g)
    for(const side of [-1,1]){
      f.box(m+side*1.08,g,.1,2.76,.19,.12,frame)
      f.box(m+side*.17,g+.84,.04,.56,.26,.11,frame)
    }
    f.box(m,g,.08,2.76,.17,.1,frame)
    f.box(m,g+2.29,2.24,.1,.18,.1,frame)
  }
  f.box(m,eave-.96,2*r+.68,.96,.55,.58,frame)
  f.box(m,eave-.12,2*r+.85,.15,.61,.67,steel)
  if(lod!==2){
    // Raised arch above the glazed doors, seen obliquely from the avenue.
    for(let j=0;j<12;j++){
      const l=j/6-1,t=l+1/6
      const edge=(u:number,h:number):Vertex=>[m+3.6*u,eave+.81-1.16*u*u+h,.63]
      f.poly(edge(l,-.95),edge(t,-.95),edge(t,0),edge(l,0),frame)
      f.poly(edge(l,0),edge(t,0),edge(t,.1),edge(l,.1),steel)
    }
    f.text('САХАРА',m,eave-.79,1.31,.65,0x392d53)
  }
}

export const place:Place={name:'sahara',buildings:[[113199747,{shell({building:{p},ring,b,bottom,y,top,tint,cap,elevation,lod}){
  if(p.length!==18||ring[0]!==p[17])return false
  const eave=y+3.78
  cap(b,ring,eave,roof)
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,m=w/2
    const g=elevation(f.x+m*f.u,f.z+m*f.v)
    const high=i>=3&&i<=7
    f.panel(m,bottom,w,eave-bottom,0,i<=2||i===17?tint:pink)
    f.panel(m,bottom,w,g+.37-bottom,.018,steel,b.basement)
    if(!high)f.box(m,eave-.16,w+.1,.16,.24,.26,steel)
    if(i===0)entrance(f,g,eave,lod)
    if(i===2){
      for(const x of [5.5,24.6])glazing(f,x,g+1,2.75,1.77,2,lod)
      if(!lod)for(const x of [9,17,29]){
        f.box(x,g+2.33,.99,.72,.37,.38,frame)
        f.pane(x-.1,g+2.4,.58,.58,.38,14)
      }
    }
    if(i===17){
      for(const [x,width,count] of [[5.2,4.7,5],[15,3.64,4],[28,1.44,2],[37,1.44,2]])
        glazing(f,x,g+.98,width,1.92,count,lod)
      if(!lod)for(const x of [11,24,34,45])f.box(x,g-.23,.13,eave-g+.15,.13,.16,steel)
    }
    if(i===16)glazing(f,m,g+1.25,3.26,1.48,3,lod)
    if(i===6){
      glazing(f,m,g+1,1.52,1.75,2,lod)
      glazing(f,m,eave+.78,1.52,1.75,2,lod)
    }
    if(i===4||i===7){
      const count=i===4?4:5
      for(let j=0;j<count;j++){
        const x=w*(j+.5)/count
        if(i===4&&j===count-1){
          glazing(f,x,g+.02,2.65,2.76,2,lod)
          f.box(x,g+2.86,3.6,.28,.92,1.02,steel)
          if(!lod)markDoor(f,'door',x,g)
        }else glazing(f,x,g+.97,1.65,1.76,2,lod)
        glazing(f,x,eave+.78,1.65,1.76,2,lod)
      }
    }
  }
  const wing:Point[]=[...p.slice(3,9),[p[3][0]+.45,p[8][1]+1.44]]
  cap(b,wing.slice().reverse(),top,roof)
  for(const [i,a] of wing.entries()){
    const f=new Face(wing[(i+1)%wing.length],a,b),w=f.length
    f.panel(w/2,eave,w,top-eave,0,pink)
    f.box(w/2,top-.17,w+.18,.17,.23,.28,steel)
  }
  return true
}}]]}
