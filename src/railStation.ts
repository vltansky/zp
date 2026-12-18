import {arch,curve} from './april.ts'
import type {Face,Vertex} from './masonry.ts'

const trim=0xfff3db,brick=0xc67d55,tile=0x883d30
type Lod=0|1|2

function turret(f:Face,x:number,y:number,lod:Lod){
  f.box(x,y-.55,4.65,1.87,.22,2.85,brick,true)
  f.box(x,y+1.24,4.98,.28,.35,3.13,trim,true)
  f.box(x,y+1.5,3.36,.8,.18,2.67,trim,true)
  const tip:Vertex=[x,y+4.8,-1.15]
  const foot:Vertex[]=[[-1.84,.45],[1.84,.45],[1.84,-2.75],[-1.84,-2.75]].map(([u,d])=>[x+u,y+2.28,d])
  for(let i=0;i<4;i++)f.poly(foot[i],foot[(i+1)%4],tip,tip,tile,i%2?.72:1)
  curve(f,x,y-.25,1.42,.38,.32,trim)
  if(lod===2)return
  for(const side of [-1,1]){
    f.box(x+side*2.05,y-1.36,.37,3.12,.32,.45,trim)
    f.box(x+side*2.05,y+1.72,.57,.2,.46,.64,trim,true)
  }
  f.box(x,y+2.09,3.69,.22,.36,3,0xd9c9af,true)
  f.box(x,y+4.71,.08,.58,-1.1,.08,0x473a35,true)
}

function historic(f:Face,edge:number,y:number,bottom:number,top:number,lod:Lod){
  const w=f.length
  f.panel(w/2,bottom,w,top-bottom,0,brick,f.batches.brick)
  f.panel(w/2,bottom,w,y+.48-bottom,.025,0x844334)
  f.box(w/2,y+2.06,w,.17,.041,.08,trim)
  f.box(w/2,top-.53,w,.34,.15,.22,trim)
  f.box(w/2,top-.19,w,.19,.32,.36,tile)
  if(w<4.4)return
  if(lod===0)for(let x=.43;x<w-.2;x+=.83)f.box(x,top-.72,.25,.23,.12,.15,trim)
  // The long track wall runs south to north, opposite the street returns.
  const n=edge===7?22:Math.max(1,Math.round(w/3.45))
  for(let i=0;i<n;i++){
    const x=(i+.5)*w/n,door=edge===7?(i===5||i===20):edge===11&&i===1
    if(door)turret(f,x,top,lod)
    const base=door?y-.45:y+1.04,r=door?1.06:.83,h=y+3.84-base
    arch(f,x,base,r*2,h,i%12,lod)
    curve(f,x,base+h,r+.21,.17,.24,trim)
    for(const side of [-1,1])f.box(x+side*(r+.18),base,.33,h,.18,.21,trim)
    if(!door)f.box(x,base-.14,2*r+.67,.16,.23,.25,trim)
    if(lod===2)continue
    f.box(x,base,.075,h,.132,.09,0x493935)
    f.box(x,base+h*.72,r*2,.08,.13,.09,0x493935)
    f.box(x,y+3.78+r,.32,.48,.24,.15,trim)
    if(door)for(const side of [-1,1])f.box(x+side*r*.5,base,r-.08,1.26,.13,.09,0x513931)
  }
}

function concourse(f:Face,edge:number,y:number,bottom:number,top:number,lod:Lod){
  const w=f.length
  f.panel(w/2,bottom,w,top-bottom,0,0xe4dfcc,f.batches.stucco)
  f.panel(w/2,bottom,w,y+3.87-bottom,.025,0x645d57)
  f.box(w/2,top-.28,w,.28,.3,.35,0xf2eee3)
  if(w<4)return
  const n=Math.round(w/2.6),bay=(w-.9)/n
  for(let i=0;i<n;i++){
    const x=.45+(i+.5)*bay,entry=w>18&&Math.abs(i+.5-n/2)<2
    f.pane(x,top-3.83,bay-.16,2.78,.086,i%12,0xb3cede)
    const base=entry?y-1:y+.73
    f.pane(x,base,bay-.18,y+3.44-base,.083,(i+edge)%12,0x98b5c4)
    if(lod<2){
      f.box(x,top-1.91,bay,.09,.16,.11,0xe8e1ce)
      f.box(x,y+2.68,bay,.12,.17,.15,0x394451)
      if(i%2===0)f.box(x-bay/2,bottom,.3,top-bottom-.22,.25,.28,0xe9e2cf)
    }
  }
  if(w>18)f.box(w/2,y+3.6,12,.32,2.75,2.86,0xe5e1d8,true)
}

export function railStation(f:Face,id:number,edge:number,y:number,bottom:number,top:number,lod:Lod){
  if(id===199547954)historic(f,edge,y,bottom,top,lod)
  else if(id===199547956)concourse(f,edge,y,bottom,top,lod)
  else return false
  return true
}
