// Shopping centres, supermarkets and trade pavilions of another town. The map
// gives a plan and a tag, so the class adds only what such halls share: a
// glazed ground floor towards the street, a plain fascia and an entrance.
import {footprint} from './massing.ts'
import {markDoor} from './doorways.ts'
import {displayGlass} from './shopGlass.ts'
import {hash} from './buildingStyle.ts'
import {streetSides} from './streetSides.ts'
import type {Face} from './masonry.ts'
import type {Building,City,Elevation} from './types.ts'

const trades=new Set(['retail','commercial','supermarket','mall'])
const stores=new Set(['mall','supermarket','department_store','doityourself','electronics','furniture','clothes','car'])
const dwellings=new Set(['apartments','residential','house','detached','kiosk','garage','garages'])
const smallest=260
const steel=0x4a4e52,silver=0xb9bdbd
const fascias=[0x5f6b73,0x7a4038,0x3f5b55,0x8a8377,0x3d4f6b]
const bay=5.4

const isTradeHall=(b:Building)=>!b.oldTown&&!dwellings.has(b.type)&&(b.levels??1)<5&&
  (trades.has(b.type)||stores.has(b.shop??''))&&footprint(b).area>=smallest

/** Store the street edges on each hall, so mesh and page worker agree. */
export function markTradeHalls(city:City,buildings:Building[],exempt:(id:number)=>boolean){
  const sides=streetSides(city,buildings,45)
  for(const b of buildings){
    if(exempt(b.id)||!isTradeHall(b))continue
    const faced=sides(b).filter(s=>s.length>7)
    if(faced.length)b.tradeHall=faced.sort((a,b)=>b.length-a.length).map(s=>s.edge)
  }
}

export interface HallWall {
  id:number
  /** A yard side has service doors and no display glass. */
  street:boolean
  /** Only the longest street wall carries the main entrance. */
  main:boolean
  y:number
  top:number
  rise:number
  levels:number
  entrances:readonly number[]
  shops:readonly {center:number;width:number}[]
  elevation:Elevation
  lod:0|1|2
}

function serviceWall(f:Face,x:number,foot:number,head:number,width:number,pick:number,lod:number){
  const wide=Math.min(width,2.4)
  if(pick%4===1&&head-foot>2.4){
    f.box(x,foot+.02,wide,2.35,.08,.1,0x5d6468)
    if(lod===2)return
    f.box(x,foot+2.37,wide+.5,.1,.55,.6,silver)
    for(const s of [-1/4,1/4])f.box(x+s*wide,foot+.1,wide/2-.14,2.15,.11,.04,0x747c80)
  }else if(pick%4!==3&&head-foot>2.2){
    f.pane(x,head-.95,wide,.75,.07,2,0x6f7f86,true)
    if(lod===2)return
    f.box(x,head-1.05,wide+.16,.1,.15,.17,silver)
    f.box(x,head-.95,.06,.75,.12,.06,steel)
  }
}

function entrance(f:Face,x:number,foot:number,head:number,w:number,seed:number,lod:number){
  displayGlass(f,x,foot+.06,w,head-foot-.06,seed%12,undefined,false,.14)
  f.box(x,head,w+1.1,.22,1.5,1.55,silver)
  if(lod===2)return
  f.box(x,foot-.02,w+.5,.09,.7,.72,0x8d897f)
  for(const s of [-1,1])f.box(x+s*w/2,foot,.14,head-foot,.22,.24,steel)
  f.box(x,foot+2.25,w,.1,.2,.09,steel)
  for(const s of [-.25,0,.25])f.box(x+s*w,foot+.06,.07,s?2.2:head-foot-.06,.2,.08,steel)
  if(!lod)for(const s of [-1,1])f.box(x+s*.13,foot+.95,.035,.55,.27,.05,silver)
  markDoor(f,'door',x,foot)
}

export function tradeHallFront(f:Face,wall:HallWall){
  const {id,y,top,rise,levels,elevation,lod,shops}=wall,w=f.length,seed=Math.floor(hash(id+53)*997)
  const n=Math.max(1,Math.round((w-.8)/bay)),step=w/n,tone=fascias[seed%fascias.length]
  const clear=(x:number,half:number)=>shops.every(s=>Math.abs(x-s.center)>s.width/2+half)
  const at=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
  // On a slope the shop floor follows the higher end of the pavement.
  const floor=Math.max(y,at(0),at(w)),head=Math.min(floor+Math.min(3.3,rise-1.1),top-.9)
  const band=Math.min(1,top-head-.35)
  const doors=wall.entrances.length?wall.entrances:wall.main?[(Math.floor(n/2)+.5)*step]:[]
  for(let i=0;i<n;i++){
    const x=(i+.5)*step,width=step-.7,foot=at(x),sill=foot+.42
    if(!wall.street&&!doors.some(d=>Math.abs(d-x)<=step/2)){
      if(clear(x,width/2))serviceWall(f,x,foot,head,width,seed+i,lod)
    }else if(clear(x,width/2)){
      const door=doors.some(d=>Math.abs(d-x)<=step/2)
      if(door&&head-foot>2.3)entrance(f,x,foot,head,Math.min(width,3.8),seed+i,lod)
      else if(head-sill>1.2){
        displayGlass(f,x,sill,width,head-sill,(seed+i*5)%12,undefined,false,.1)
        if(lod<2){
          f.box(x,foot-.1,width+.1,sill-foot+.1,.15,.17,steel)
          for(const s of [-1/6,1/6])f.box(x+s*width,sill,.07,head-sill,.15,.07,steel)
          f.box(x,head-.07,width,.07,.16,.07,steel)
          if(!lod&&head-sill>2.4)f.box(x,sill+(head-sill)*.74,width,.06,.15,.06,steel)
        }
      }
    }
    for(let j=1;j<levels;j++){
      const base=y+j*rise+.75,h=Math.min(rise-1.5,2)
      if(h<.7||base+h>top-.5||base<head+Math.min(.5,band))continue
      f.pane(x,base,width,h,.07,2,0x6f7f86,true)
      if(lod===2)continue
      f.box(x,base-.1,width+.16,.1,.17,.19,silver)
      for(const s of [-1/6,1/6])f.box(x+s*width,base,.06,h,.12,.06,steel)
    }
  }
  if(wall.street&&!shops.length)f.box(w/2,head+.05,w+.1,band-.1,.3,.32,tone)
  if(lod<2){
    for(let i=0;i<=n;i++){
      const x=Math.max(.25,Math.min(w-.25,i*step))
      if(clear(x,.25))f.box(x,at(x)-.2,.5,top-at(x),.24,.26,0xcbc8c0)
    }
  }
  f.box(w/2,top-.3,w+.1,.36,.32,.34,steel)
}
