import type {Face} from './masonry.ts'
import type {Frontage} from './storefronts.ts'
import {opening,balcony,strip} from './fittings.ts'
import {markDoor} from './doorways.ts'
import {displayGlass} from './shopGlass.ts'
import {interiors} from './retail.ts'
import {flower} from './april.ts'

type Lod=0|1|2
const cream=0xeadfc6,tuff=0x9c7054,bronze=0x76513c

function atrium(f:Face,y:number,top:number,lod:Lod){
  const w=f.length,x=w/2
  // Three broad recessed bays, then a lower ribbon of six bays across
  // the entire crown. The central glazed part spans half the facade.
  const middle=w*.51,base=y+3.81,belt=top-2.92
  for(let row=0;row<3;row++){
    const wide=row===2,n=wide?6:3,span=(wide?w:middle)/n
    const floor=(belt-base)/2,h=wide?top-belt:floor,z=wide?belt:base+floor*row
    for(let i=0;i<n;i++){
      const u=x+(i-(n-1)/2)*span
      displayGlass(f,u,z+.13,span-.32,h-.31,interiors.indexOf('showroom'),[i,n,span*n],false,.11)
      if(lod!==2){
        f.panel(u,z+h*.77,span,.084,.22,cream)
        for(let j=-1;j<=1;j++)f.panel(u+j*span/4,z+.13,.071,h-.31,.23,cream)
      }
    }
    for(let j=0;j<=n;j++)f.box(x+(j-n/2)*span,z,.39,h,.48,.51,cream)
    f.box(x,z-.13,n*span+.36,.34,.53,.55,cream)
  }
  f.box(x,top-.14,w+.45,.4,.68,.7,cream)
  const crown=w*.52
  f.box(x,top-.09,crown,2.07,.71,.75,cream)
  f.box(x,top+1.94,crown+.39,.25,.83,.9,cream)
  f.text('ТОРГОВИЙ ЦЕНТР',x,top+.24,1.35,.74,0x493b32)
  f.box(x,y+3.54,w,.32,1.28,1.33,cream,true)
  // Double doors under the central pediment, distinct from the side tenants.
  f.box(x,y+2.58,4.22,.16,.4,.21,cream)
  f.box(x,y+.02,4.22,.12,.42,.36,bronze)
  for(const dx of [-2.04,-1.02,0,1.02,2.04])f.box(x+dx,y,.094,2.6,.41,.19,cream)
  f.panel(x,y+.15,2.03,2.41,.32,0x3b4a4e)
  if(!lod)markDoor(f,'door',x,y)
  // Raised lettering inside the shallow triangular frame.
  for(const s of [-1,1]){
    f.box(x+s*4.71,y+3.86,.17,1.52,1.34,.2,bronze)
    strip(f,x+s*4.87,y+5.32,x,y+7.23,1.35,.16,bronze)
    if(!lod)strip(f,x+s*4.6,y+4.91,x,y+6.79,1.33,.07,cream)
    f.box(x+s*4.87,y,.36,3.54,.82,.85,cream)
    if(!lod)f.box(x+s*.19,y+.75,.055,.85,.53,.13,cream)
  }
  f.box(x,y+3.91,9.58,.14,1.38,.19,bronze)
  f.text('АФІНА',x+.06,y+4.04,1.97,1.41,0x372f28)
  f.text('АФІНА',x,y+4.12,1.97,1.43,0xf7daa2)
  if(lod<2)for(const s of [-1,1]){
    const side=(w-middle)/2
    for(let k=1;k<6;k++)f.panel(x+s*(middle/2+side*k/6),base,.026,belt-base,.03,tuff)
    for(let k=1;k<5;k++)f.panel(x+s*(middle+side)/2,base+(belt-base)*k/5,side,.022,.032,tuff)
  }
}

function portico(f:Face,y:number,top:number,lod:Lod){
  const w=f.length,h=top-y
  f.panel(w/2,y+.19,w-.24,h-1.38,.032,0x716e66)
  f.box(w/2,top-1.25,w+.32,1.28,.66,.7,0xc7d4cc)
  for(let i=0;i<4;i++){
    const x=.61+i*(w-1.22)/3
    f.box(x,y,.58,h-1.11,.57,.63,cream)
    for(const [offset,width] of [[0,.91],[.21,.76],[h-1.89,.71],[h-1.55,.92],[h-1.37,1.06]]){
      f.box(x,y+offset,width,.2,.69,.72,cream)
    }
    if(!lod)flower(f,x,top-1.69,.72,.21,lod)
  }
}

export function metalurhivBays(f:Face,id:number,edge:number,y:number,rise:number,top:number,lod:Lod,shops:Frontage[]){
  const mall=id===312042813,tile=id===163553678
  if(!mall&&!tile&&id!==163559988)return false
  if(id===163559988&&edge===0){portico(f,y,top,lod);return true}
  if(edge!==(mall?9:tile?7:4))return false
  const w=f.length
  if(mall)atrium(f,y,top,lod)
  else{
    f.box(w/2,top-.3,w,.24,.42,.46,cream)
    if(tile&&lod!==2){
      for(let k=1;k<26;k++)f.panel(w/2,y+.42*k,w,.019,.016,tuff)
      if(!lod)for(let k=0;k<26;k++)for(let x=.61*(k%2);x<w;x+=1.22)f.panel(x,y+.42*k,.017,.42,.017,tuff)
    }
  }
  const n=mall?19:Math.round(w/3.48)
  for(let i=0;i<n;i++){
    const x=w*(i+.5)/n
    if(!shops.some(s=>Math.abs(x-s.center)<s.width/2+1.16)){
      if(mall){
        displayGlass(f,x,y+.13,w/n-.12,3.25,interiors.indexOf('general'),[i%3,3,w/n*3],false,.14)
        f.box(x-w/(2*n),y+.21,.096,3.5,.23,.26,cream)
      }else opening(f,x,y+.83,1.69,1.96,i,!lod)
    }
    if(mall)continue
    const bay=i%5===2
    if(bay){
      f.box(x,y+rise+.16,2.71,2*rise-.27,.83,.87,tile?0xc89570:0x786a61,true)
      f.box(x,y+rise,2.91,.23,.95,1,cream)
      f.box(x,top-.81,2.94,.2,.94,1,bronze)
    }
    for(let j=1;j<3;j++){
      const floor=y+j*rise
      if(bay){
        f.pane(x,floor+.65,2.13,2.15,.86,i%10)
        if(lod<2)for(const s of [-1,1])f.box(x+.39*s,floor+.65,.068,2.15,.92,.12,cream)
      }else{
        opening(f,x,floor+.92,1.68,1.89,i+j,!lod)
        if(i%5===4&&j===2)balcony(f,x,floor+.27,2.51,i,!lod,false)
      }
    }
  }
  return true
}
