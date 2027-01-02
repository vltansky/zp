import {decimal,tr} from './i18n.ts'
import {duration} from './itinerary.ts'
import {telemetry} from './telemetry.ts'

const key=(route:string)=>'zp-sectors-v1-'+route
const time=(cs:number)=>duration(cs/100)+decimal('.'+String(cs%100).padStart(2,'0'))
const delta=(cs:number)=>cs===0?'±0':(cs<0?'−':'+')+decimal((Math.abs(cs)/100).toFixed(2))+tr(' с')
function records(route:string):number[]|undefined{
  try{
    const a=JSON.parse(localStorage.getItem(key(route))??'null')
    if(Array.isArray(a)&&a.length===3&&a.every(n=>Number.isSafeInteger(n)&&n>0))return a
  }catch{/* Storage is optional. */}
}

// Store hundredths at the crossings, so the three times add up to the lap.
export class Sectors{
  readonly route:string
  private readonly best?:number[]
  private readonly splits:number[]=[]
  private last=0
  constructor(route:string){
    this.route=route
    this.best=records(route)
  }
  get count(){return this.splits.length}
  split(seconds:number){
    const i=this.count,at=Math.round(seconds*100)
    this.splits.push(at-this.last)
    this.last=at
    return tr('Ділянка ')+(i+1)+'/3 · '+time(this.splits[i])+(this.best?' · '+delta(this.splits[i]-this.best[i]):'')
  }
  finish(seconds:number){
    if(this.count!==2)return
    this.splits.push(Math.round(seconds*100)-this.last)
    if(!this.splits.every(n=>n>0))return
    const best=this.splits.map((n,i)=>Math.min(n,this.best?.[i]??n))
    try{
      localStorage.setItem(key(this.route),JSON.stringify(best))
      telemetry?.used('route','sectors-saved')
    }catch{telemetry?.used('route','sectors-unsaved')}
    return best
  }
  result(best:number[]){
    const card=document.createElement('div')
    card.className='routeResult'
    const table=document.createElement('table')
    const header=table.createTHead().insertRow()
    for(const label of [tr('Ділянка'),tr('Час'),this.best?tr('Попередній рекорд'):tr('Рекорд'),tr('Різниця')]){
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
    card.append(table,ideal)
    return card
  }
}
