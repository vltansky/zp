import {markDoor} from '../../doorways.ts'
import {floorAboveStairToe,riser,tread} from '../../entrances.ts'
import type {Face} from '../../masonry.ts'
import type {Elevation} from '../../types.ts'
import type {Frontage} from '../../storefronts.ts'
import {passportEntries,type PassportEntry} from '../../metalYardPassportPlan.ts'

function passportPorch(f:Face,s:PassportEntry,height:Elevation,lod:number,drawDoor:boolean){
  const x=f.length*s.center,px=f.x+f.u*x,pz=f.z+f.v*x
  const y=floorAboveStairToe(px,pz,f.u,f.v,height,s)
  const foot=y-s.count*riser,base=Math.min(foot,height(px,pz))-.25
  const step=0xa49a88,edge=0xb9ae9a
  if(s.side)f.box(x,base,2*s.landing,y-base,s.width,s.width,step)
  for(let i=s.count;i>=0;i--){
    const d=s.landing+tread*i,top=y-i*riser
    const at=s.side?x+s.side*(s.landing+(i-.5)*tread):x
    if(s.side&&!i)continue
    const width=s.side?tread:s.width,depth=s.side?s.width:d
    f.box(at,base,width,top-base,depth,s.side?depth:i?tread:d,step)
    if(lod<2)f.box(at,top-.032,width,.035,depth+.008,.075,edge)
  }
  if(!drawDoor)return
  markDoor(f,'stair',x,y)
  const width=Math.min(s.width-.16,s.hood?1.32:1.24)
  f.box(x,y,width+.27,2.35,.156,.15,s.hood?0xb1a492:step)
  f.panel(x,y+.035,width,2.16,.175,s.hood?0x383b35:0x45423c)
  if(s.hood){
    f.box(x,y+2.47,width+.73,.11,.77,.79,0x5d6356)
    if(lod<2)for(const sign of [-1,1])f.box(x+sign*(width/2+.22),y+2.32,.043,.14,.61,.52,0x57554b)
  }
  if(lod===0)f.box(x+width*.30,y+1.06,.08,.065,.212,.044,0x979181)
}


export function drawPassportPorches(f:Face,id:number,edge:number,height:Elevation,lod:number,shops?:Frontage[]){
  const doors=passportEntries.get(id)?.filter(d=>d.edge===edge)
  for(const door of doors??[]){
    // The plan fixes the porch. A surveyed storefront still owns its door.
    const storefrontDoor=shops?.some(shop=>Math.abs(shop.center-f.length*door.center)<shop.width/2+1.05)
    passportPorch(f,door,height,lod,!storefrontDoor)
  }
  return doors?.map(d=>f.length*d.center)
}
