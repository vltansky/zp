import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'

const pale=0xe1ded2,plinth=0x76736b,glass=0x384a50,frame=0xaeb3b1

// A band of glazing with transoms. The mullions stay on the glass side
// of the recess, leaving the approaches and the original solid intact.
function ribbon(f:Face,x:number,y:number,w:number,h:number,cols:number,rows:number,lod:number){
  f.panel(x,y,w,h,.035,glass)
  if(lod===2)return
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const u=x+w*((i+.5)/cols-.5),v=y+h*j/rows
    f.pane(u,v,w/cols-.09,h/rows-.09,.055,5,0x82959b)
  }
  if(!lod)for(let i=0;i<=cols;i++)f.panel(x+w*(i/cols-.5),y,.066,h,.085,frame)
}

// Former cinema on Preobrazhenskoho. The three-bay foyer is recessed
// on the short return, with the high auditorium on the viewer's right.
// No post-2018 mural, tenant logos or advertising.
const palace:BuildingHooks={shell({building:{p},ring,b,bottom,y,cap,elevation,lod}){
  if(p.length!==10)return false
  const low=y+9.3,high=y+15.8
  cap(b,ring,low,0x807e77)
  const hall=[p[0],p[1],p[8],p[9]]
  cap(b,hall.slice().reverse(),high,0x807e77)
  for(const [i,a] of hall.entries()){
    const f=new Face(hall[(i+1)%4],a,b),m=f.length/2
    f.panel(m,low,2*m,high-low,0,pale,b.stucco)
    f.box(m,high-.18,2*m+.24,.18,.13,.16,frame)
    if(i!==1)for(const x of [.21,2*m-.21])f.box(x,low,.42,high-low,.17,.18,pale)
  }
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),m=f.length/2
    f.panel(m,bottom,2*m,.46+y-bottom,0,plinth,b.basement)
    f.panel(m,y+.46,2*m,low-y-.46,0,pale,b.stucco)
    if(i!==0&&i!==9)f.box(m,low-.16,2*m,.16,.09,.12,frame)
    if(i===1){
      const g=elevation(f.x+m*f.u,f.z+m*f.v)
      const span=(2*m-.85)/3
      for(let j=-1;j<=1;j++){
        const x=m+span*j
        ribbon(f,x,g+4.03,span-.6,2.37,4,1,lod)
        if(j!==1)ribbon(f,x,g+(j?.94:.02),span-.6,j?1.95:2.87,4,1,lod)
      }
      for(let k=0;k<=3;k++)f.box(.425+k*span,g-.3,.58,low-g+.3,.25,.26,pale)
      for(const [v,h] of [[2.9,1.09],[6.42,1.86]])f.box(m,g+v,2*m,h,.26,.3,pale)
      if(!lod)markDoor(f,'door',m,g)
      if(!lod)for(const s of [-1,1])f.box(m+s*.13,g+.89,.042,.65,.14,.08,frame)
    }
    if(i===0){
      const x=2*m-4,g=elevation(f.x+x*f.u,f.z+x*f.v)
      ribbon(f,x,g,2.28,2.88,2,1,lod)
      f.box(x,g+2.89,3.88,.65,.33,.36,pale)
    }
    if(i===9){
      for(let j=0;j<6;j++)ribbon(f,2.2+j*3.28,y+1.25,1.55,1.98,2,1,lod)
      f.box(m,y+4.22,2*m,.22,.24,.26,pale)
    }
  }
  return true
}}

// The long edge opposite the parking aisles, not the short service wall.
// The name over this entrance changed. Keep the roofline clear.
const mall:BuildingHooks={facade({building:{p},b,bottom,top,elevation,lod}){
  if(p.length!==7)return false
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,x=w/2
    f.panel(x,bottom,w,top-bottom,0,0xd7dad6)
    f.box(x,top-.24,w,.24,.15,.18,frame)
    if(i!==1){
      if(lod<2)for(let j=4;j<w;j+=4)f.panel(j,bottom,.055,top-bottom,.025,frame)
      continue
    }
    const g=elevation(f.x+x*f.u,f.z+x*f.v)
    ribbon(f,x,g-.12,w-.5,top-g-2.12,34,4,lod)
    f.box(x,g+4.18,33,.8,4.1,4.22,0x9eaaa9,true)
    f.box(x,g+4.98,33.26,.15,4.24,4.33,pale,true)
    for(let j=-2;j<=2;j++)f.box(x+j*7.78,g-.4,.54,4.58,.26,.27,frame)
    if(lod!==2)for(const s of [-1,1]){
      const door=x+3.89*s
      if(!lod)markDoor(f,'shop',door,g,{span:[-2.9,2.9]})
      f.box(door,g-.02,5.8,3.31,.12,.16,glass)
      for(let j=-2;j<=2;j++)f.panel(door+j*1.41,g,.08,3.26,.15,frame)
      f.panel(door,g+2.65,5.8,.09,.15,frame)
    }
  }
  return true
}}

// Project 5403. Both 24-vertex ways already contain the cantilevers.
// Keep stock doors, shop fronts and the vertical circulation on edge 0.
// Draw the slab edges and glazing inside the mapped projections.
const stacks=[3,7,10,14,17,21]
const twins:BuildingHooks={
  upperBay:edge=>stacks.includes(edge),
  facade({building:{p},b,y,top,lod}){
    if(p.length!==24)return false
    const rise=(top-y-.66)/16
    for(const i of stacks){
      const f=new Face(p[i+1],p[i],b),w=f.length
      f.panel(w/2,y+rise,w-.12,15*rise,.08,glass)
      for(let j=1;j<16;j++){
        const base=y+j*rise
        f.panel(w/2,base,w-.08,1.08,.12,0xd4d0c1)
        if(lod===2)continue
        f.box(w/2,base,w,.16,.2,.22,0x97978f)
        f.pane(w/2,base+1.12,w-.28,rise-1.24,.1,5,0x93a4a5)
        if(!lod)for(let k=1;k<4;k++)f.panel(k*w/4,base+1.1,.06,rise-1.13,.14,pale)
      }
    }
    return false
  }
}

export const place:Place={name:'baburka',buildings:[
  [99250334,palace],[99009369,mall],[99982611,twins],[200241785,twins]
]}
