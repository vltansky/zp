import type {Player} from '../motion.ts'
import type {World} from '../geography.ts'
import {distSegSq,inside} from '../planar.ts'

// What a thrown thing can hit. Walls in the city are outlines, so a building
// ends at its roof and lower things a little over a person's head.
const lowTop=2.6,storey=3.1
/** `obstacle` covers what stands still. People and traffic have their own height. */
export type Hitting=Pick<Player,'world'|'obstacle'>
const seeing={top:0}

function building(w:World,x:number,z:number,y:number,r:number){
  for(const b of w.near(x,z).walls){
    let near=inside(x,z,b.p)
    for(let i=0,j=b.p.length-1;i<b.p.length&&!near;j=i++)near=distSegSq(x,z,b.p[i],b.p[j])<(r+.02)**2
    if(!near)continue
    const top=b.height??(b.levels??1)*storey+.6
    return y<w.height(b.p[0][0],b.p[0][1])+top
  }
}
/** Something solid at this height. Fences count up to their own top. */
export function solid(p:Hitting,x:number,y:number,z:number,r=.06){
  const w=p.world,up=y-w.ground(x,z,y)
  seeing.top=0
  if(w.wall(x,z,r,y,true,y,true,seeing))return building(w,x,z,y,r)??true
  if(seeing.top>up)return true
  return up<lowTop&&p.obstacle(x,z,r)
}
/** Unit vector away from what stands at the point, against the flight if it is unclear. */
export function facing(p:Hitting,x:number,y:number,z:number,vx:number,vz:number):[number,number]{
  let u=0,v=0
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,s=Math.sin(a),c=Math.cos(a)
    if(!solid(p,x+s*.3,y,z+c*.3)){u+=s;v+=c}
  }
  const n=Math.hypot(u,v),k=Math.hypot(vx,vz)||1
  return n>.6?[u/n,v/n]:[-vx/k,-vz/k]
}
/** On their own feet outdoors, with nothing else going on. */
export const afoot=(p:Player)=>!(p.drive||p.seat||p.swim||p.trip||p.ride||p.passage||p.craft?.active||
  p.inClub||p.belowStreet||p.vault||p.clubAction||p.grip)
