import {shopMark} from './chains.ts'
import type {Face} from './masonry.ts'
import type {Elevation} from './types.ts'

const metal=0x455259,trim=0xd2d2c5,slate=0x647178

function parkingEntrance(f:Face,x:number,base:number,low:number,lod:number){
  const w=f.length
  f.box(x,base-.28,11.8,4.05,.13,.17,metal)
  for(let i=-3;i<=3;i++){
    const u=x+i*1.62
    f.pane(u,base+.12,1.54,3.24,.164,5,0x8ea3ac)
    f.box(u-.79,base,.079,3.45,.23,.09,trim)
    if(lod===0&&Math.abs(i)<=1)f.box(u+.62,base+.91,.04,.45,.31,.1,trim)
  }
  f.box(x,base+2.57,11.5,.086,.25,.1,trim)
  f.box(x,base+3.36,13.2,.29,2.1,2.17,metal,true)
  f.box(x,base+3.64,12.9,1.62,.27,.32,0x284764)
  f.panel(x,base+3.68,12.92,.13,.29,0xeb812f)
  shopMark(f,'silpo',x,base+3.86,4,1.33,.31)
  for(const s of [-1,1]){
    f.text('ВХІД',x+s*4.71,base+4.09,.61,.32,0xfff5dc,true)
    for(let j=0;j<3;j++){
      const u=x+s*(7.65+j*2.93)
      if(u<1.5||u>w-1.5)continue
      f.box(u,base+.35,2.89,3.02,.125,.14,metal)
      f.pane(u,base+.5,2.67,2.68,.157,2+j,0x9eaeb1)
    }
  }
  f.box(w/2,low-.37,w,.23,.2,.29,slate)
}

export function mallYard(f:Face,y:number,low:number,lod:number,height:Elevation){
  const w=f.length,m=w/2
  const grade=(x:number)=>height(f.x+x*f.u,f.z+x*f.v)
  const base=grade(m)
  // Match the sloping yard with short plinths. A single datum leaves the
  // uphill service doors buried and a strip of bare wall below the others.
  const n=Math.ceil(w/2.7)
  for(let i=0;i<n;i++){
    const x=w*(i+.5)/n
    f.panel(x,grade(x)-.52,w/n,1.04,.033,0x545656)
    if(lod<2)f.panel(x+w/n/2-.03,y-2,.035,low-y+2,.04,0x758087)
  }
  f.box(m,low-.24,w,.26,.23,.28,metal)
  f.box(m,low-1.51,w,.19,.16,.19,slate)
  // Project the OSM doorway onto the actual wall. Counting edges fails
  // when short chords are added around the corner on Zaitseva.
  const dx=1536.44-f.x,dz=820.32-f.z,x=dx*f.u+dz*f.v
  if(x>7&&x<w-7&&Math.abs(dx*f.v-dz*f.u)<.2){
    parkingEntrance(f,x,grade(x),low,lod)
    return
  }
  if(w<5)return
  const docks=w>=14?2:1
  for(let i=0;i<docks;i++){
    const x=w*(i+.5)/docks,h=grade(x),width=Math.min(4.1,w*.51)
    const door=Math.min(3.51,low-h-1.85)
    if(door<2.1)continue
    f.box(x,h-.34,width+.4,door+.48,.096,.11,metal)
    f.panel(x,h,width,door,.114,0x989b95)
    if(lod<2)for(let j=.22;j<door;j+=.24)f.panel(x,h+j,width,.026,.124,0x656965)
    f.box(x,h+door+.12,width+.87,.16,1.1,1.16,metal,true)
    for(const s of [-1,1]){
      const u=x+s*(width/2+.11)
      f.panel(u,h+.06,.15,1.16,.127,0xefaf43)
      if(!lod)for(let k=0;k<3;k++)f.panel(u,h+.14+k*.34,.15,.15,.13,0x292824)
    }
  }
  if(w>9){
    for(let i=1;i<=Math.floor(w/4);i++){
      const x=w*i/(Math.floor(w/4)+1)
      f.panel(x,low-1.24,2.27,.72,.092,metal)
      f.pane(x,low-1.16,2.09,.55,.12,i%4,0x93a4a1)
    }
  }
  if(lod<2)f.box(.22,base-1.1,.14,low-base+1.1,.26,.17,0x555f62)
}

export function rearBlock(f:Face,low:number,top:number,lod:number){
  const w=f.length
  // The casing has open joints. Keep the structural wall behind every panel at all LODs.
  f.panel(w/2,low,w,top-low,0,0x757773,f.batches.stucco)
  f.box(w/2,top-.28,w,.32,.21,.29,metal,true)
  const n=Math.round(w/6.7)
  for(let i=0;i<n;i++){
    const x=(i+.5)*w/n
    f.box(x,low,w/n-.27,top-low-.29,.068,.09,i%3?0xbeb9a9:0xb3ad9c)
    for(const h of [low+2.36,low+5.69,low+9.02]){
      f.panel(x,h,w/n-.83,1.23,.09,metal)
      for(const s of [-1,1])f.pane(x+s*(w/n-.98)/4,h+.07,(w/n-1.08)/2,1.08,.118,5+i%3,0x92a3aa)
      if(lod<2)f.box(x,h-.07,w/n-.62,.11,.23,.26,trim)
    }
  }
  if(w>40){
    f.box(w*.5,top-4.81,13.1,2.55,.28,.29,0x2a4b69)
    f.text('УКРАЇНА',w*.5,top-4.61,2.08,.32,0xffda89,true)
  }
}
