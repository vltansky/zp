import type {Face} from '../../../../masonry.ts'
import {archedWindow,bays,framedWindow,type Lod} from './openings.ts'

export interface Coat {wall:number;trim:number;ground:number;shop:number}
/** Storey heights shared by the two houses on the theatre square. */
export const storeys=[.9,5.3,9.3,13.3,17.3] as const
export const eaveHeight=21

function balcony(f:Face,x:number,y:number,w:number,c:number,lod:Lod){
  f.box(x,y-.5,w,.2,1,1,c)
  if(lod){f.panel(x,y-.3,w,.95,1,c);return}
  f.box(x,y+.55,w,.12,1.02,.14,c)
  for(let i=0;i<=8;i++)f.box(x+(i/8-.5)*(w-.14),y-.3,.14,.85,.98,.1,c)
  for(const s of [-1,1])f.box(x+s*(w/2-.07),y-.3,.14,.95,1,1,c)
}

/** One wall of a five-storey avenue house from the 1950s. `loggias` marks bays
 * with a stack of round-headed openings; `shops` glazes the ground floor. */
export function avenueWall(f:Face,y:number,bottom:number,c:Coat,lod:Lod,
  {from=0,to=f.length,loggias=[],shops=false,balconies=0}:{from?:number;to?:number;loggias?:readonly number[];shops?:boolean;balconies?:number}={}){
  const m=(from+to)/2,w=to-from
  f.panel(m,bottom,w,y+eaveHeight-bottom,0,c.wall)
  f.panel(m,bottom,w,y+.7-bottom,.06,0x77736c)
  f.panel(m,y+.7,w,4.1,.03,c.ground)
  f.box(m,y+4.75,w,.28,.2,.2,c.trim)
  f.box(m,y+eaveHeight-1.1,w+.2,.3,.18,.18,c.trim)
  f.box(m,y+eaveHeight-.35,w+.9,.4,.55,.6,c.trim)
  if(w<4)return
  const n=Math.max(1,Math.round(w/3.35)),xs=bays(from,to,n)
  for(const [i,x] of xs.entries()){
    const loggia=loggias.includes(i)
    if(loggia&&lod<2)for(const s of [-1,1])f.box(x+s*1.25,y+5,.34,eaveHeight-6.1,.3,.3,c.trim)
    for(const [k,h] of storeys.entries()){
      if(!k){
        if(shops){
          f.pane(x,y+(i%4===1?.15:1),2.5,i%4===1?3.2:2.5,.07,i%4===1?12:2)
          if(lod<2)f.box(x,y+3.75,2.9,.5,.16,.12,c.shop)
        }else framedWindow(f,x,y+1.7,1.45,1.9,.05,lod,c.trim,1)
      }else if(loggia)archedWindow(f,x,y+h+.35,1.7,2.9,.04,lod,{frame:c.trim,pane:2})
      else{
        framedWindow(f,x,y+h+.75,1.4,2,.03,lod,c.trim,(i*3+k*5)%4)
        if(k===1&&!lod)f.box(x,y+h+3.05,2.1,.16,.28,.28,c.trim)
        if(balconies&&k>1&&k<4&&i%balconies===2)balcony(f,x,y+h+.5,2.7,c.trim,lod)
      }
    }
  }
}

/** Posts and two rails standing on the eave line. */
export function balustrade(f:Face,y:number,c:number,lod:Lod,from=0,to=f.length){
  const m=(from+to)/2,w=to-from
  if(lod===2){f.box(m,y,w,.95,.3,.3,c,true);return}
  f.box(m,y,w,.2,.3,.3,c,true)
  f.box(m,y+.8,w,.18,.34,.38,c,true)
  const n=Math.max(1,Math.round(w/3.35))
  for(let i=0;i<=n;i++)f.box(from+.25+i*(w-.5)/n,y,.5,1.12,.38,.44,c,true)
  if(!lod)for(const x of bays(from,to,n*6))f.box(x,y+.2,.17,.6,.22,.16,c,true)
}
export {balcony}
