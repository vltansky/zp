import {column,inward} from '../../../classicalParts.ts'
import {markDoor} from '../../../doorways.ts'
import type {Face} from '../../../masonry.ts'
import {halfDisc,prism,tangent,turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {balustrade,pediment,pilaster} from './parts/classical.ts'
import {hipped} from './parts/roofs.ts'
import {bays,belt,edge,opening,parallel,plot,walls} from './parts/walls.ts'

const ochre=0xcbb07c,white=0xf2f0e9,sheet=0x858b8e,silver=0x9aa1a5,pink=0xd9b7aa
const oak=0xc07a30,black=0x34302d,cream=0xe6dcb4,glass=0x8d99a0
const eave=5.3

function rows(g:Face,x0:number,x1:number,y:number,lod:number){
  const count=Math.max(1,Math.round((x1-x0)/2.9))
  bays(x0,x1,count,(x,i,s)=>{
    opening(g,x,y+1,1.25,2.45,lod,white,4,glass)
    if(i)pilaster(g,x-s/2,y+.3,y+4.5,.42,.14,Math.max(1,lod),white)
  })
}

// Octagonal belvedere on the terrace: a room with eight arched lights, a ribbed
// silver dome and the long weather-vane needle.
function belvedere(f:Face,x:number,d:number,y:number,lod:number){
  const a=[x,d] as const,r=2.75,turn=Math.PI/8,face=r*Math.cos(turn)
  prism(f,a,[[r,y-.2],[r,y+3]],8,turn,cream)
  prism(f,a,[[r+.08,y+2.55],[r+.5,y+2.85],[r+.5,y+3.15],[r,y+3.2]],8,turn,white)
  for(let i=0;i<8;i++){
    const t=tangent(f,a,face,i*Math.PI/4)
    t.panel(0,y+.5,1,1.1,.04,0x4b5a63)
    halfDisc(t,0,y+1.6,.5,.04,0x4b5a63,[8,5,3][lod])
    if(lod)continue
    halfDisc(t,0,y+1.6,.68,.07,white,8,.5)
    for(const s of [-1,1])t.box(s*.92,y,.24,2.6,.12,.12,white)
    t.panel(0,y+.5,.06,1.5,.06,white)
    t.panel(0,y+1.25,1,.06,.06,white)
  }
  prism(f,a,[[r+.35,y+3.15],[r+.1,y+3.6],[r-.25,y+4.1],[r-.85,y+4.65],[r-1.7,y+5.05],[.22,y+5.25]],8,turn,silver)
  turned(f,a,[[.22,y+5.2],[.3,y+5.5],[.1,y+5.75],[.05,y+9.6],[0,y+9.7]],lod?5:8,0x4a4b4a)
  if(!lod){
    f.box(x+.15,y+8.9,1,.07,d+.03,.07,black,true)
    f.box(x+.5,y+8.75,.35,.36,d+.02,.05,black,true)
  }
}

export const place:Place={name:'mykolaivShipbuildingMuseum',buildings:[[180399013,{
  shell({building,b,y,bottom,elevation,cap,lod}){
    const p=building.p
    if(p.length!==20)return false
    const f=edge(p,0,b),w=f.length,mid=w/2,top=y+eave
    const faces=walls(b,p,bottom,top,ochre)
    cap(b,p,top,sheet)
    belt(faces,bottom,y+.35-bottom,.08,0x8d8478)
    belt(faces,y+4.45,.75,.12,white)
    belt(faces,top-.15,.2,.38,white)
    for(const [i,g] of faces.entries()){
      const main=Math.abs(g.x-f.x)+Math.abs(g.z-f.z)<.1&&i>=0&&Math.abs(g.length-w)<.1
      if(!main&&g.length>3)rows(g,.8,g.length-.8,y,lod)
    }
    hipped(f,-18.6,41.6,-16.5,0,top,2.9,lod,sheet,{seams:.9})
    hipped(f,-7.5,0,-2,18,top,2,lod,sheet)
    hipped(f,25.55,33.8,-2,17.7,top,2,lod,sheet)
    // Portico: eight columns, windows in seven bays with doors in the third and fifth.
    const span=20.4,l=mid-span/2,r=mid+span/2,step=span/7,out=1.9
    const floor=Math.max(y,elevation(f.x+mid*f.u,f.z+mid*f.v))+.06
    f.box(mid,bottom,span+1.4,floor-bottom,out+.5,out+.5,0xa39c90)
    for(let i=0;i<8;i++){
      const at=inward(f,l+step*i,out-.35),n=[14,8,5][lod]
      column(b,at,floor,y+4.25,.36,n,white)
      f.box(l+step*i,y+4.1,.98,.2,out+.14,.98,white,true)
      if(lod<2)column(b,at,y+3.85,y+4.1,.44,n,white)
      if(!lod)column(b,at,floor,floor+.2,.48,n,white)
    }
    for(let i=0;i<7;i++){
      const x=l+step*(i+.5)
      if(i!==2&&i!==4){opening(f,x,y+1,1.3,2.5,lod,white,4,glass);continue}
      f.panel(x,floor,1.7,3.4,.06,oak)
      for(const s of [-1,1])f.pane(x+s*.36,floor+1.1,.56,2.05,.09,4,0x6c6258)
      if(!lod)markDoor(f,'door',x,floor)
    }
    for(const x of [l-1.4,r+1.4])opening(f,x,y+1,1.3,2.5,lod,white,4,glass)
    f.box(mid,y+4.3,span+1.3,.85,out+.2,out+.2,white)
    f.box(mid,y+5.1,span+2,.22,out+.5,out+.5,white)
    const gable=y+5.32
    pediment(f,mid,gable,span+1.7,3,out+.35,9,0x8f887a,ochre,sheet)
    const g=parallel(f,out+.06),seg=[16,9,5][lod]
    halfDisc(g,mid,gable+.5,1.45,.03,white,seg)
    halfDisc(g,mid,gable+.57,1.28,.06,0x8fa3b0,seg)
    if(!lod)for(let i=1;i<6;i++){
      const a=Math.PI*i/6,c=Math.cos(a),s=Math.sin(a)
      g.poly([mid+.03*s,gable+.57-.03*c,.08],[mid+1.28*c+.03*s,gable+.57+1.28*s-.03*c,.08],[mid+1.28*c-.03*s,gable+.57+1.28*s+.03*c,.08],[mid-.03*s,gable+.57+.03*c,.08],white)
    }
    // Attic and terrace behind the pediment.
    const half=6.7,front=-1.6,back=-12.4,deck=y+11.3
    const attic=plot(f,mid-half,mid+half,back,front)
    const sides=walls(b,attic,y+eave,deck,ochre)
    cap(b,attic,deck,white)
    belt(sides,deck-.5,.25,.2,0xa89c86)
    belt(sides,deck-.25,.28,.45,0xa89c86)
    for(const s of sides)balustrade(s,0,s.length,deck,1.1,.1,lod,white,2.6)
    const a=parallel(f,front)
    if(lod<2){
      // Plain dark swags stand for the carved trophies at both ends.
      for(const s of [-1,1])for(const [dx,dy,sw,sh] of [[5.7,-1.55,.9,.9],[5,-1.35,.9,.55],[4.4,-1.2,.6,.35]])
        a.box(mid+s*dx,deck+dy,sw,sh,.16,.16,black)
      a.text('МУЗЕЙ СУДНОБУДУВАННЯ І ФЛОТУ',mid,deck-1.15,.52,.05,black)
      for(const s of sides)for(const x of [.25,s.length-.25])s.box(x,deck+.1,.7,.95,.2,.5,pink,true)
    }
    belvedere(f,mid,(front+back)/2,deck,lod)
    return true
  }
}]]}
