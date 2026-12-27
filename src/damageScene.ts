import type * as T from 'three'
import {panels} from './damagePanels.ts'
import {pageProps,poseProp,type Prop} from './damageParts.ts'
import {damageKey,mode,repairs,type Strike} from './streetDamage.ts'

type State={hit:Strike,start:number,settled:boolean}
export class DamageScene{
  private props=new Map<string,Prop>()
  private states=new Map<string,State>()
  private check=0
  get active(){return this.states.size>0}
  publish?:(event:Strike)=>void
  managed=false
  neighbours?:()=>Iterable<{x:number,z:number}>
  private changed:()=>void
  constructor(changed:()=>void){this.changed=changed}
  mount(group:T.Group){
    const list=pageProps.get(group)??[]
    for(const p of list){
      const key=damageKey(p)
      this.props.set(key,p)
      if(p.panel){
        const record=p.panel.record
        let row=panels.get(record)
        if(!row)panels.set(record,row=[])
        row.push(p)
      }
      const state=this.states.get(key)
      if(state)poseProp(p,state.hit,(performance.now()-state.start)/1000)
    }
    return ()=>{
      for(const p of list){
        const key=damageKey(p)
        if(this.props.get(key)===p)this.props.delete(key)
        if(p.panel)panels.delete(p.panel.record)
      }
    }
  }
  strike(p:Prop,power:number,nx:number,nz:number){
    const {kind,x,z}=p
    const event:Strike={type:'strike',kind,x,z,power:Math.min(100,power),angle:Math.atan2(nx,-nz)}
    if(power>.35&&this.apply(event)&&mode(kind,power)!=='shake')this.publish?.(event)
    return !!p.down
  }
  apply(hit:Strike,settled=false){
    const key=damageKey(hit),old=this.states.get(key),now=performance.now()
    if(old&&old.hit.power>=hit.power||!old&&this.states.size>=512)return false
    this.states.set(key,{hit,start:now-(settled?2000:0),settled})
    const p=this.props.get(key)
    if(p){
      poseProp(p,hit,settled?2:0)
      if(p.kind==='lamp'||p.kind==='tree')this.changed()
    }
    return true
  }
  repair(key:string){
    if(!this.states.delete(key))return
    const p=this.props.get(key)
    if(p){poseProp(p);if(p.kind==='tree'||p.kind==='lamp')this.changed()}
  }
  reset(){
    for(const key of this.states.keys()){
      const prop=this.props.get(key)
      if(prop)poseProp(prop)
    }
    if(this.states.size)this.changed()
    this.states.clear()
    this.managed=false
  }
  snapshot(){
    return [...this.states.values()].filter(s=>mode(s.hit.kind,s.hit.power)!=='shake').map(s=>s.hit)
  }
  frame(player:{x:number,z:number}){
    if(!this.states.size)return
    const now=performance.now(),check=!this.managed&&now>=this.check
    if(check)this.check=now+1000
    for(const [key,state] of this.states){
      const age=now-state.start,{hit}=state
      if(!state.settled){
        const p=this.props.get(key)
        if(age>=1200&&mode(hit.kind,hit.power)==='shake'){this.repair(key);continue}
        if(p)poseProp(p,hit,age/1000)
        if(age>=1200)state.settled=true
      }
      if(check&&repairs(hit,age,[player])&&repairs(hit,age,this.neighbours?.()??[]))this.repair(key)
    }
  }
}
