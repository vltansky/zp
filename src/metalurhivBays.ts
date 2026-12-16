import type {Face} from './masonry.ts'
import type {Frontage} from './storefronts.ts'
import {opening,balcony,strip} from './fittings.ts'
import {flower} from './april.ts'

type Lod=0|1|2
const cream=0xeadfc6,tuff=0x9c7054,bronze=0x76513c,glass=0x849ca8

function atrium(f:Face,y:number,top:number,lod:Lod){
  const w=f.length,x=w/2
  for(let row=0;row<3;row++){
    const wide=row===2,n=wide?7:3,span=wide?w/7:5.8
    const base=y+4.14+3.55*row
    for(let i=0;i<n;i++){
      const u=x+(i-(n-1)/2)*span
      f.pane(u,base,span-.32,3.29,.11,6+i%3,glass)
      for(const s of [-1,1])f.box(u+s*(span-.26)/2,base,.22,3.45,.39,.43,cream)
      if(lod!==2){
        f.box(u,base+2.59,span,.075,.28,.21,cream)
        for(let j=-1;j<=1;j++)f.box(u+j*span/4,base,.076,3.32,.28,.21,cream)
      }
    }
    f.box(x,base-.18,n*span,.25,.37,.39,cream)
  }
  f.box(x,top-.44,w,.46,.54,.59,cream)
  f.box(x,top-.17,18.2,1.28,.43,.76,cream)
  f.text('ТОРГОВЫЙ ЦЕНТР',x,top+.09,.53,.49,bronze)
  f.box(x,y+3.73,w,.29,1.28,1.33,cream,true)
  for(const s of [-1,1]){
    f.box(x+s*4.3,y+4.02,.17,1.32,.95,.2,bronze)
    strip(f,x+s*4.5,y+5.23,x,y+6.98,.92,.14,bronze)
  }
  f.box(x,y+5.18,9.21,.13,.96,.21,bronze)
  f.text('АФИНА',x,y+4.16,.96,.97,0xe4bc77)
  if(!lod)for(let k=0;k<5;k++){
    const u=9.1+(k+.5)*(w/2-9.1)/5
    for(const s of [-1,1])f.panel(x+s*u,y+4.12,.021,6.78,.024,tuff)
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
        f.pane(x,y+.39,w/n-.15,2.95,.12,5,glass)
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
