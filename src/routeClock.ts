import {decimal,tr} from './i18n.ts'
import {atFinish,duration} from './itinerary.ts'
import {finishLine} from './bestTime.ts'
import {telemetry} from './telemetry.ts'
import type {Point} from './types.ts'

type Position={x:number;z:number}
type Toast=(message:string,ms:number)=>void
const key=(route:string)=>'zp-sectors-v1-'+route
const time=(cs:number)=>duration(cs/100)+decimal('.'+String(cs%100).padStart(2,'0'))
const delta=(cs:number)=>cs===0?'±0':(cs<0?'−':'+')+decimal((Math.abs(cs)/100).toFixed(2))+tr(' с')
function records(route:string):number[]|undefined{
  try{
    const a=JSON.parse(localStorage.getItem(key(route))??'null')
    if(Array.isArray(a)&&a.length===3&&a.every(n=>Number.isSafeInteger(n)&&n>0))return a
  }catch{/* Storage is optional. */}
}

// Routes allow detours. Use two concentric finish radii, counted only on
// first entry. The original finish test still decides the final sector.
export class RouteClock{
  readonly route:string
  readonly drive:boolean
  elapsed=0
  private readonly third:number
  private readonly best?:number[]
  private readonly splits=[0,0,0]
  private count=0
  private last=0
  private remaining:number
  private readonly retry:()=>void
  private readonly reach?:number

  constructor(route:string,drive:boolean,start:Position,goal:Point,retry:()=>void,reach?:number){
    this.route=route;this.drive=drive;this.retry=retry;this.reach=reach
    this.remaining=Math.hypot(start.x-goal[0],start.z-goal[1])
    this.third=this.remaining/3
    this.best=records(route)
  }
  tick(step:number,p:Position,goal:Point,toast:Toast){
    this.elapsed+=step
    const d=Math.hypot(p.x-goal[0],p.z-goal[1])
    if(this.reach?d<this.reach:atFinish(p.x,p.z,goal,this.drive)){
      const text=finishLine(this.route,this.elapsed)
      telemetry?.used('route','finished-'+this.route)
      this.splits[2]=Math.round(this.elapsed*100)-this.last
      // Skipping a gate (e.g. a position jump) must not set sector records.
      if(this.count===2&&this.splits.every(n=>n>0))this.result(text,toast)
      else toast(text,3500)
      return true
    }
    const gate=this.third*(2-this.count)
    if(this.count<2&&d<=gate&&this.remaining>gate){
      const at=Math.round(100*(this.elapsed-step*(gate-d)/(this.remaining-d)))
      const i=this.count++
      this.splits[i]=at-this.last
      this.last=at
      toast(tr('Ділянка ')+(i+1)+'/3 · '+time(this.splits[i])+(this.best?' · '+delta(this.splits[i]-this.best[i]):''),2600)
    }
    this.remaining=d
    return false
  }
  private result(text:string,toast:Toast){
    const best=this.splits.map((n,i)=>Math.min(n,this.best?.[i]??n))
    try{
      localStorage.setItem(key(this.route),JSON.stringify(best))
      telemetry?.used('route','sectors-saved')
    }catch{telemetry?.used('route','sectors-unsaved')}
    toast(text,12000)
    const panel=document.getElementById('toast')!
    const card=document.createElement('div')
    card.className='routeResult'
    const title=document.createElement('strong')
    title.textContent=text
    const table=document.createElement('table')
    const header=table.createTHead().insertRow()
    for(const label of [tr('Ділянка'),tr('Час'),this.best?tr('До старту'):tr('Рекорд'),tr('Різниця')]){
      const th=document.createElement('th')
      th.textContent=label;header.append(th)
    }
    const body=table.createTBody()
    this.splits.forEach((n,i)=>{
      const row=body.insertRow()
      const diff=this.best?n-this.best[i]:undefined
      for(const value of [String(i+1),time(n),time(this.best?.[i]??n),diff===undefined?'—':delta(diff)])row.insertCell().textContent=value
      if(diff!==undefined&&diff<0)row.className='faster'
    })
    const ideal=document.createElement('span')
    ideal.textContent=tr('Сума рекордів · ')+time(best[0]+best[1]+best[2])
    const button=document.createElement('button')
    button.type='button';button.textContent=tr('Ще раз')
    button.onclick=()=>{
      panel.hidden=true
      telemetry?.used('route','sectors-retry')
      this.retry()
    }
    card.append(title,table,ideal,button)
    panel.replaceChildren(card)
  }
}
