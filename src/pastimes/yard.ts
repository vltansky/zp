import {key,size,type World} from '../geography.ts'
import {rememberedGames} from '../places/scenery/pravdyYards.ts'
import type {Point} from '../types.ts'
import {yardGames} from '../yardGames.ts'

// The tables, bars and carpet frames of yardEquipment.ts, in its own numbers.
export interface YardSpot{id:string;kind:'domino'|'bars'|'rug';p:Point;angle:number;seed:number}
export const bar={left:-1.42,right:0,height:2.28}
export const frame={half:1.46,height:1.58}
/** Every fifth frame is drawn with a carpet on it. */
export const hasRug=(s:YardSpot)=>s.kind==='rug'&&s.seed%5===0

export const fromSpot=(s:YardSpot,u:number,v:number):Point=>{
  const c=Math.cos(s.angle),k=Math.sin(s.angle)
  return [s.p[0]+u*c-v*k,s.p[1]+u*k+v*c]
}
export const toSpot=(s:YardSpot,x:number,z:number):Point=>{
  const c=Math.cos(s.angle),k=Math.sin(s.angle),dx=x-s.p[0],dz=z-s.p[1]
  return [dx*c+dz*k,dz*c-dx*k]
}
export function yardSpots(w:World,x:number,z:number,reach=40){
  const found:YardSpot[]=[]
  const add=(g:Omit<YardSpot,'id'>)=>{
    if(Math.hypot(g.p[0]-x,g.p[1]-z)<reach)found.push({id:g.p.map(Math.round).join(),kind:g.kind,p:g.p,angle:g.angle,seed:g.seed})
  }
  rememberedGames.forEach(add)
  const i=Math.floor(x/size),j=Math.floor(z/size)
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    const cell=w.cells.get(key(a,b))
    if(cell)yardGames(w,cell).forEach(add)
  }
  return found
}
/** What the player could use from here: by the bar, at the table, in front of the carpet. */
export function yardOffer(spots:readonly YardSpot[],p:{x:number;z:number;yaw:number}){
  for(const s of spots){
    const [u,v]=toSpot(s,p.x,p.z)
    if(s.kind==='bars'){
      if(u>bar.left+.15&&u<bar.right-.15&&Math.abs(v)<.8)return s
    }else if(s.kind==='domino'){
      if(Math.abs(u)<1.35&&Math.abs(v)<1.75)return s
    }else if(Math.abs(u)<1.35&&Math.abs(v)<1.55&&Math.abs(v)>.15){
      // Facing the carpet, not the street behind.
      const [a,b]=fromSpot(s,u*.4,0),dx=a-p.x,dz=b-p.z,d=Math.hypot(dx,dz)
      if(dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw)>d*.5)return s
    }
  }
}

// A carpet starts full of last year's dust. The first blows raise the most.
export class Carpet{
  dust=1
  blows=0
  hit(power:number){
    const cloud=Math.min(this.dust,.045+.095*power)
    this.dust=Math.max(0,this.dust-cloud)
    if(this.dust<.005)this.dust=0
    this.blows++
    return cloud
  }
}
