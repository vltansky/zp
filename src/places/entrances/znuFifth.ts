import type {EntrancePlace,Solid} from '../place.ts'

export const fifthStair={edge:6,center:.14,width:14.2,landing:2.7,count:7,rise:0}
export const columns=[-5.61,-1.87,1.87,5.61]
export const row=1.95
export const place:EntrancePlace={name:'znu-fifth',stairs:[[60905932,fifthStair]],toeAligned:[60905932],
  approaches:[[60905932,(_,push)=>{
    push(fifthStair.edge,fifthStair,columns.map((x):Solid=>[x,row,1.12,1.12]))
    return true
  }]]
}
