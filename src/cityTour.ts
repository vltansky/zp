import {tr} from './i18n.ts'
import type {Place,Point} from './types.ts'
import {entryAltitude} from './overlookZoom.ts'

// From the island across the river, then along the avenue to the park.
const visits=[
  ['island',tr('Запорозька Січ')],['slavutych',tr('Стадіон над Дніпром')],
  ['april',tr('Перехрестя із Соборним проспектом')],['city-hall',tr('Початок бульвару Шевченка')],
  ['circus',tr('Круглий купол на Рекордній')],['festival',tr('У центрі міста')],
  ['damba',tr('Спуск через балку Капустянку')],['rainbow',tr('Вознесенівський парк')]
] as const

export function tourStops(places:readonly Place[]){
  return visits.flatMap(([id,caption])=>{
    const place=places.find(p=>p.id===id)
    if(!place)return []
    const focus=Math.hypot(place.target[0]-place.p[0],place.target[1]-place.p[1])<150?place.target:place.p
    return [{name:place.name,caption,focus}]
  })
}

const smooth=(t:number)=>t*t*(3-2*t)
const dwell=4.5

// A sample is only committed after the district under it can be drawn.
export class CityTour{
  index=0
  paused=false
  private time=0
  private pending=0
  private from:Point
  private yaw:number
  private height=entryAltitude
  private tilt=.55
  constructor(readonly stops:ReturnType<typeof tourStops>,start:Point,heading:number){
    this.from=start
    this.yaw=heading
  }
  private duration(){
    const point=this.stops[this.index].focus
    return Math.min(9,2+Math.hypot(point[0]-this.from[0],point[1]-this.from[1])/400)
  }
  sample(dt:number,reduced:boolean){
    const travel=this.duration()
    this.pending=this.time+(this.paused?0:dt)
    const t=reduced?1:smooth(Math.min(1,this.pending/travel))
    const orbit=reduced?0:smooth(Math.max(0,Math.min(1,(this.pending-travel)/dwell)))
    const [x,z]=this.stops[this.index].focus
    const lift=reduced?0:Math.sin(Math.PI*t)**2
    return {
      x:this.from[0]+(x-this.from[0])*t,z:this.from[1]+(z-this.from[1])*t,
      altitude:this.height+(172-this.height)*t+290*lift-24*orbit,
      heading:this.yaw+(reduced?0:.22*t+.56*orbit),
      tilt:this.tilt+(.69-this.tilt)*t-.26*lift
    }
  }
  commit(reduced:boolean){
    this.time=this.pending
    return this.time>=(reduced?0:this.duration())+dwell
  }
  next(view:{x:number;z:number;heading:number;altitude:number;tilt:number}){
    if(this.index+1===this.stops.length)return false
    this.from=[view.x,view.z]
    this.height=view.altitude;this.yaw=view.heading;this.tilt=view.tilt
    this.time=this.pending=0
    this.index++
    return true
  }
}
