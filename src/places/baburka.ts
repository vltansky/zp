import {baburkaTowers} from './scenery/kosmosTowers.ts'
import {shopMark} from '../chains.ts'
import {amstor,entry} from './scenery/baburkaAmstor.ts'
import {collegeLink,southClassrooms,westClassrooms} from './scenery/baburkaCollege.ts'
import {hospital5,southAnnex,westWing} from './scenery/baburkaHospital.ts'
import {opening} from '../fittings.ts'
import {steps} from '../facades.ts'
import {stairs} from '../entrances.ts'
import {baburkaPavilions} from '../baburkaMarkets.ts'
import {markDoor} from '../doorways.ts'
import {Face,type Vertex} from '../masonry.ts'
import {atbHall} from './metalurhivAtb.ts'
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

// Roof signs on open steel rails. Angles and letter spacing from the two
// parking-lot views of 15 August, measured along the glass from p[2].
function mallSigns(f:Face,top:number,lod:number){
  const red=0xb6252e,steel=0x73777a
  for(const [x,width] of [[entry,13.4],[87,14]]){
    if(lod<2){
      f.box(x,top+.28,width,.07,-.18,.12,steel,true)
      for(let j=-2;j<=2;j++)f.box(x+width*j*.23,top-.12,.07,1.4,-.23,.08,steel,true)
    }
  }
  for(const [j,c] of [...'АМСТОР'].entries())f.text(c,entry+(j-2.5)*2.23,top+.24,3.18,.1,red,true)
  // Freestanding green letters with a two-colour separator, no backboard.
  for(const [j,c] of [...'COMFY'].entries())f.text(c,80.9+j*1.89,top+.21,2.38,.12,0x18713a,true)
  f.text('UA',93.08,top+.21,2.2,.13,0x18713a,true)
  const edge=(x:number,a:number,d:number):Vertex=>[x+.63*Math.cos(a),top+1.34+.63*Math.sin(a),d]
  for(const [x,d,col] of [[89.85,.13,0xababaf],[90.92,.15,0xe34a1d]]){
    for(let j=0;j<6;j++){
      const a=j*Math.PI/6,b=(j+1)*Math.PI/6
      f.poly(edge(x,-a,d),edge(x,a,d),edge(x,b,d),edge(x,-b,d),col)
    }
  }
  shopMark(f,'eva',76.3,top-2.31,5.38,2.3,.19)
  shopMark(f,'silpo',entry,top-3.33,8.48,3.37,.23)
  f.panel(46,top-2.24,10.2,2.19,.12,0x86385b)
}

const mall:BuildingHooks={facade({building:{p},b,bottom,top,elevation,lod}){
  if(p.length!==7)return false
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,x=w/2
    const side=i===2
    f.panel(x,bottom,w,top-bottom,0,side?0xe1a425:0xd7dad6)
    if(side)f.panel(x,top-2.3,w,2.3,.04,pale)
    f.box(x,top-.24,w,.24,.15,.18,frame)
    if(i!==1){
      if(lod<2)for(let j=4;j<w;j+=4)f.panel(j,bottom,.055,top-bottom,.025,frame)
      continue
    }
    const g=elevation(f.x+x*f.u,f.z+x*f.v)
    ribbon(f,x,g-.12,w-.5,top-g-2.12,34,4,lod)
    mallSigns(f,top,lod)
    f.box(entry,g+4.18,33,.8,4.1,4.22,0x9eaaa9,true)
    f.box(entry,g+4.98,33.26,.15,4.24,4.33,pale,true)
    for(let j=-2;j<=2;j++)f.box(entry+j*7.78,g-.4,.54,4.58,.26,.27,frame)
    if(lod!==2)for(const s of [-1,1]){
      const door=entry+3.89*s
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

// Nikopol turn. Follow the 1.3–1.55 m fall along the long walls with
// individual thresholds. The unbroken roof and fascia link each row.
// Shutters, glass, apron and posts are confined to the wall face.
const pavilion:BuildingHooks={facade({building,b,bottom,top,tint,elevation,lod}){
  const {p,id}=building,edge=baburkaPavilions.get(id)
  if(p.length!==4||edge===undefined)return false
  const steel=0x5c7278,shutter=0xa0abad
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,m=w/2
    f.panel(m,bottom,w,top-bottom,0,tint)
    f.box(m,top-.16,w+.24,.16,.12,.14,steel)
    if(i!==edge){
      if(!lod)for(let x=1.4;x<w;x+=1.4)f.panel(x,bottom,.04,top-bottom-.16,.015,shutter)
      continue
    }
    const n=Math.round(w/3.65),span=w/n
    const beam=top-.47
    f.box(m,beam,w,.31,.68,.72,steel,true)
    f.panel(m,beam+.04,w,.045,.69,pale)
    for(let j=0;j<n;j++){
      const x=(j+.5)*span,g=elevation(f.x+x*f.u-.38*f.v,f.z+x*f.v+.38*f.u)
      const door=x-span/2+.65,h=Math.min(2.35,beam-g-.12)
      f.panel(x,bottom,span-.06,g+.24-bottom,.025,plinth)
      f.panel(x,g,span-.19,h,.04,steel)
      const closed=(j+id)%4===0
      if(closed){
        f.panel(x,g+.04,span-.34,h-.16,.065,shutter)
        if(!lod)for(let k=.2;k<h-.14;k+=.18)f.panel(x,g+k,span-.34,.025,.075,frame)
        continue
      }
      f.panel(door,g+.03,.94,h-.11,.07,glass)
      f.panel(x+.51,g+.65,span-1.34,h-.73,.07,glass)
      if(lod===2)continue
      f.pane(door,g+.4,.78,h-.59,.092,5,0x72888e)
      f.pane(x+.51,g+.71,span-1.5,h-.86,.092,5,0x82959b)
      f.panel(x+.51,g+.69,.074,h-.81,.115,frame)
      if(!lod){
        f.box(door+.34,g+.88,.035,.34,.16,.08,frame)
        f.box(x+.51,g+.56,span-1.27,.09,.17,.18,frame)
        markDoor(f,'shop',door,g,{span:[-.65,span-.65]})
      }
    }
  }
  return true
}}

// The children's library at 17-A. Its panoramic windows predate the
// 2021 refurbishment. The two glazed walls meet at the southeast corner.
const library:BuildingHooks={facade({building:{p,id},b,bottom,y,top,tint,lod}){
  const stair=stairs.get(id)
  if(p.length!==6||!stair)return false
  const floor=y+stair.rise
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,m=w/2
    f.panel(m,bottom,w,floor-bottom,0,plinth,b.basement)
    f.panel(m,floor,w,top-floor,0,tint)
    f.box(m,top-.63,w+.15,.63,.14,.17,0x898c86)
    if(i!==1&&i!==stair.edge)continue
    const sill=floor+.21,h=top-sill-.66
    const count=i===1?7:14,pitch=w/count
    ribbon(f,m,sill,w-.15,h,count,1,lod)
    f.panel(m,sill+h*.58,w,.085,.105,pale)
    if(!lod)for(let j=0;j<=count;j++)f.panel(j*pitch,sill,.09,h,.13,pale)
    if(i!==stair.edge)continue
    steps(f,id,y,0xaaa79e)
    f.box(m,floor,pitch*2,2.54,.15,.18,frame)
    for(const side of [-1,1]){
      const x=m+side*pitch/2
      f.panel(x,floor+.09,pitch-.14,2.31,.18,glass)
      if(!lod)f.box(m+side*.18,floor+.96,.036,.52,.26,.09,pale)
    }
    if(!lod)markDoor(f,'door',m,floor)
  }
  return true
}}

// The photo from the library corner also shows the lower glazing stack
// on the tower's east wall. Continue its rhythm upwards as an estimate.
const libraryTower:BuildingHooks={
  upperBay:(edge,j)=>edge===3&&j===2,
  facade({building:{p},b,y,top,lod}){
    if(p.length!==8)return false
    const f=new Face(p[4],p[3],b),m=f.length/2,rise=(top-y-.66)/12
    for(let j=1;j<12;j++){
      const floor=y+j*rise
      ribbon(f,m,floor+.92,4.34,rise-1.04,6,1,lod)
      f.panel(m,floor,4.4,.9,.1,j===1?0x98887b:pale)
      if(!lod)f.box(m,floor-.04,4.49,.13,.21,.23,frame)
    }
    return false
  }
}

// The south elevation has low window bands and a narrow attic strip.
// Finish the unseen sides in the same rhythm. Leave both diagonal cuts
// through the courtyard wing bare, including at the parapet.
const hospital:BuildingHooks={shell({building:{id,p,levels},ring,b,bottom,y,top,cap,lod}){
  const wing=Math.abs(id)===westWing,ward=id===hospital5
  if(!levels||p.length!==(wing?6:ward?33:4))return false
  cap(b,ring,top,0x858078)
  const rise=(top-y-.66)/levels
  for(const [i,a] of p.entries()){
    if(wing&&(i===2||i===5||id<0&&i===0)||id===southAnnex&&i===3)continue
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,m=w/2
    f.panel(m,bottom,w,y+.58-bottom,0,plinth,b.basement)
    f.panel(m,y+.58,w,top-y-.58,0,pale,b.stucco)
    f.panel(m,top-.18,w,.18,.04,frame)
    if(w<4)continue
    const span=w-1.25,cols=Math.max(2,Math.round(span/1.55))
    for(let j=0;j<levels;j++){
      if(ward&&(i===32&&j<3||i===30&&!j))continue
      ribbon(f,m,y+(j+.31)*rise,span,wing?2:1.46,cols,1,lod)
    }
    if(ward&&i===29)for(let j=0;j<4;j++)f.panel(m+span*(j-1.5)/4,top-.9,span/4-.55,.37,.04,glass)
  }
  return true
}}

// The connector has walls only along its two exposed sides. The taller
// sections close the junctions without windows inside the adjoining roofs.
const classrooms:BuildingHooks={shell({building:{id,p,levels},ring,b,bottom,y,top,cap,lod,tint}){
  const link=id===collegeLink,west=id===westClassrooms
  if(levels!==(link?1:3)||p.length!==(id===southClassrooms?6:5))return false
  cap(b,ring,top,0x858078)
  for(const [i,a] of p.entries()){
    if(link&&i!==0&&i!==2)continue
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,m=w/2
    f.panel(m,bottom,w,y+.55-bottom,0,plinth,b.basement)
    f.panel(m,y+.55,w,top-y-.55,0,tint,b.stucco)
    f.box(m,top-.19,w,.19,.095,.25,0xb2aaa0,true)
    if(w<4||west&&i===1||id===southClassrooms&&i===5)continue
    const cols=Math.max(1,Math.round(w/3.5))
    for(let row=0;row<levels;row++)for(let j=0;j<cols;j++){
      opening(f,(j+.5)*w/cols,y+1.08+row*3.6,2.16,1.82,id+i+row+j,lod===0,'landing')
    }
  }
  return true
}}

export const place:Place={name:'baburka',buildings:[
  [westClassrooms,classrooms],[southClassrooms,classrooms],[collegeLink,classrooms],
  [hospital5,hospital],[southAnnex,hospital],[westWing,hospital],[-westWing,hospital],
  // Rubana receives the single shop door. Only glass on the highway side.
  [357563055,atbHall(4,3,0,false)],
  ...baburkaTowers,
  [98942006,library],[98942005,libraryTower],
  [99250334,palace],[amstor,mall],[99982611,twins],[200241785,twins],
  ...Array.from(baburkaPavilions.keys(),id=>[id,pavilion] as const)
]}
