import {yard149Play} from './yard149Plan.ts'
import type {PlayUnit} from './mapDetail.ts'
import type {Point} from './types.ts'

export type PlayTop=number|((x:number,z:number)=>number)
export type PlayLine=(a:Point,b:Point,r:number,top?:PlayTop)=>void

// Each probe belongs to one walker. The wider body clears the edge before
// the feet leave it, but only the inner footprint can support a landing.
export class PlayProbe {
  top=0
  play=this
  contact=false
  support=0
  limit=0
  reset(limit:number){
    this.contact=false
    this.support=0
    this.limit=limit
    return this
  }
  accepts(height:number,inside:boolean){
    this.contact=true
    if(height>this.limit&&inside)return false
    if(inside)this.support=Math.max(this.support,height)
    return true
  }
}

export function playStyle(id:string){
  return id==='osm/n4317791691'?0:id==='mtm/170'?2:
        id.split('').reduce((n,s)=>(n*31+s.charCodeAt(0))>>>0,0)%4
}

// Local axes and heights follow playStructures. Moving rides keep their
// own boarding action. The thin posts and rope have no standing surface.
export function playHeight(p:PlayUnit,u:number,v:number,site:string){
  const l=p.length/2
  switch(p.kind){
    case 'house':return 1.95-.52*Math.abs(v)/.81
    case 'bridge':return Math.abs(u)<1?1.16+.26*(1-u*u):2.8-.6*Math.abs(v)
    case 'tower':
      if(Math.abs(u+.46)<.78&&(site===yard149Play||playStyle(site)!==0))return 2.76-.64*Math.abs(v)
      return 1.11*Math.min(1,Math.max(.12,u+2.08),Math.max(.12,(2.08-u)/2))
    case 'platform':return .93
    case 'steps':return .12+.8*(u+l)/p.length
    case 'slide':return p.length>3?Math.max(.14,1.09*Math.min((u+l)/1.3,(l-u)/(p.length-1.3))):1.09*(l-u)/p.length
    case 'bench':return .49
    case 'monkey':return p.ref==='arched-panel'?2.28:2.08
    case 'ladder':return 1.71
    case 'horizontal':return 2.2
    case 'bar':return 1.23
    case 'tyres':return .35
    case 'sandpit':return Math.abs(u)>l-.15||Math.abs(v)>p.width/2-.15?.21:.06
    default:return 0
  }
}
