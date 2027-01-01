import {axis,block,piers} from '../scenery/silpoPisky.ts'
import type {EntrancePlace,Solid} from '../place.ts'

export const stair={edge:3,center:axis/147.9,width:11.8,landing:2.6,count:5,rise:0,flare:0}
export const place:EntrancePlace={name:'silpo-pisky',toeAligned:[block],stairs:[[block,stair]],
  approaches:[[block,({p},push)=>{
    if(p.length!==4)return false
    const length=Math.hypot(p[0][0]-p[3][0],p[0][1]-p[3][1])
    // An approach tests solids within 26 m. Use two flat sections south
    // of the real stairs to keep every pier inside its contact region.
    for(const [start,end,centre] of [[0,40,axis],[40,72,56],[72,101,86.5]]){
      const solids:Solid[]=[[(start+end)/2-centre,.21,end-start,.42]]
      for(const t of piers)if(t>=start&&t<end)solids.push([t-centre,.325,1.86,.65])
      if(!start)solids.push([0,.71,11.54,1.42])
      push(stair.edge,start?{...stair,center:centre/length,width:0,landing:0,count:0}:stair,solids)
    }
    return true
  }]]}
