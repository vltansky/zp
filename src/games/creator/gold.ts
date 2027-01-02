import type {Point} from '../../types.ts'
import {distance} from '../../planar.ts'

export const pins=['cops','robbers','gold'] as const
export type Pin=typeof pins[number]
export type Side=Exclude<Pin,'gold'>
export type Design={points:Partial<Record<Pin,Point>>,seconds:number,speed:number}
export type Layout=Design&{points:Record<Pin,Point>}
export const other=(s:Side):Side=>s==='cops'?'robbers':'cops'
export const blank=():Design=>({points:{},seconds:120,speed:10})
export const complete=(d:Design):d is Layout=>pins.every(k=>!!d.points[k])
export function valid(d:Design,bounds:number[]){
  const [x,z,u,v]=bounds
  return !!d&&!!d.points&&Number.isInteger(d.seconds)&&[60,120,180].includes(d.seconds)&&[7,10,14].includes(d.speed)
    &&Object.keys(d.points).every(k=>pins.includes(k as Pin))&&pins.every((k,i)=>{
      const p=d.points[k]
      return !p||Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=x&&p[0]<=u&&p[1]>=z&&p[1]<=v
        &&pins.slice(0,i).every(j=>!d.points[j]||distance(p,d.points[j]!)>=55)
    })
}
export class Gold{
  holder?:Side
  winner?:Side|'draw'
  touching=false
  elapsed=0
  readonly game:Layout
  constructor(game:Layout){this.game=game}
  step(dt:number,cops:Point,robbers:Point){
    if(this.winner)return
    this.elapsed+=dt
    const {points:p,seconds}=this.game
    const a=distance(cops,p.gold),b=distance(robbers,p.gold)
    const hit=distance(cops,robbers)<=5
    if(!this.holder){
      if(Math.min(a,b)<=12&&a!==b)this.holder=a<b?'cops':'robbers'
    }else if(hit&&!this.touching){
      // One impact transfers the gold. Separate the cars before another take.
      this.holder=other(this.holder)
    }
    this.touching=hit
    if(this.holder&&distance(this.holder==='cops'?cops:robbers,p[this.holder])<=14)this.winner=this.holder
    else if(this.elapsed>=seconds)this.winner='draw'
  }
}
