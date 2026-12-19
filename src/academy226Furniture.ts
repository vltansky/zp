import {SphereGeometry} from 'three'
import type {World} from './geography.ts'
import type {Batch} from './street.ts'
import type {Seat} from './types.ts'
import {academy226,academyStreetFixtures} from './academy226Plan.ts'

const foliage=new SphereGeometry(.5,6,4)

export function academyFurniture(batch:Batch,w:World,lod:number,inside:(x:number,z:number)=>boolean,
  bench:(x:number,z:number,a:number,seat:Seat)=>void){
  // Only the cells touching the entrance need to look up the academy.
  if(!inside(-638,-1225)&&!inside(-650,-1223))return
  const b=w.city.buildings.find(b=>b.id===academy226)
  if(!b)return
  const {benches,pots,yaw}=academyStreetFixtures(b)
  for(const p of benches)if(inside(...p))bench(...p,yaw,{backrest:true,seats:4,material:'wood'})
  for(const [x,z] of pots)if(inside(x,z)){
    const y=w.height(x,z)
    batch.block(x,y+.12,z,.97,.35,.59,0xc5c3ae,yaw)
    batch.block(x,y+.30,z,1.05,.11,.66,0xe0ddc8,yaw)
    batch.block(x,y+.368,z,.92,.032,.51,0x635843,yaw)
    for(const u of [-.28,0,.28]){
      const xx=x+Math.cos(yaw)*u,zz=z-Math.sin(yaw)*u
      batch.block(xx,y+.112,zz,.19,.225,.49,0xc8c4ae,yaw)
      batch.block(xx,y+.451,zz,.34,.22,.43,0x60813f,yaw,foliage)
      if(lod<2){
        batch.block(xx-.06,y+.557,zz+.10,.095,.06,.093,0xc99043,yaw,foliage)
        batch.block(xx+.10,y+.522,zz-.12,.091,.06,.087,0xb47e32,yaw,foliage)
      }
    }
  }
}
