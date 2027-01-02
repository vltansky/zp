import {keyCap} from './cardKeys.ts'
import {Sectors} from './sectors.ts'
import {tr} from './i18n.ts'
import {atFinish} from './itinerary.ts'
import {finishLine} from './bestTime.ts'
import {telemetry} from './telemetry.ts'
import type {Point} from './types.ts'

type Position={x:number;z:number}
type Toast=(message:string,ms:number)=>void
// Routes allow detours. Use two concentric finish radii, counted only on
// first entry. The original finish test still decides the final sector.
export class RouteClock{
  readonly route:string
  readonly drive:boolean
  elapsed=0
  private readonly third:number
  private readonly sectors:Sectors
  private remaining:number
  private readonly retry:()=>void
  private readonly reach?:number

  constructor(route:string,drive:boolean,start:Position,goal:Point,retry:()=>void,reach?:number){
    this.route=route;this.drive=drive;this.retry=retry;this.reach=reach
    this.remaining=Math.hypot(start.x-goal[0],start.z-goal[1])
    this.third=this.remaining/3
    this.sectors=new Sectors(route)
  }
  tick(step:number,p:Position,goal:Point,toast:Toast){
    this.elapsed+=step
    const d=Math.hypot(p.x-goal[0],p.z-goal[1])
    if(this.reach?d<this.reach:atFinish(p.x,p.z,goal,this.drive)){
      const text=finishLine(this.route,this.elapsed)
      telemetry?.used('route','finished-'+this.route)
      const best=this.sectors.finish(this.elapsed)
      if(best)this.result(text,toast,best)
      else toast(text,3500)
      return true
    }
    const gate=this.third*(2-this.sectors.count)
    if(this.sectors.count<2&&d<=gate&&this.remaining>gate){
      const at=this.elapsed-step*(gate-d)/(this.remaining-d)
      toast(this.sectors.split(at),2600)
    }
    this.remaining=d
    return false
  }
  private result(text:string,toast:Toast,best:number[]){
    toast(text,12000)
    const panel=document.getElementById('toast')!
    const card=this.sectors.result(best)
    const title=document.createElement('strong')
    title.textContent=text
    const button=document.createElement('button')
    button.type='button';button.textContent=tr('Ще раз')
    button.insertAdjacentHTML('beforeend',keyCap('KeyY',document.body.classList.contains('touchUi')))
    button.onclick=()=>{
      panel.hidden=true
      telemetry?.used('route','sectors-retry')
      this.retry()
    }
    card.prepend(title);card.append(button)
    panel.replaceChildren(card)
  }
}
