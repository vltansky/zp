import type * as T from 'three'
import {panels} from './damagePanels.ts'
import {pageProps,poseProp,type Prop} from './damageParts.ts'
import {detailBlocked} from './mapDetail.ts'
import {debris} from './damageDebris.ts'
import {accepts,needsWork,contactDistance,damageKey,mode,reach,repairs,secondary,type Strike} from './streetDamage.ts'

type State={hit:Strike,start:number,settled:boolean,damaged:number,reacted:boolean}
export class DamageScene{
  private props=new Map<string,Prop>()
  private states=new Map<string,State>()
  // Broken here, whole on a relay that has restarted, and when to mend it.
  private stale=new Map<string,number>()
  private check=0
  private surfaces=new Set<Prop>()
  private effects=new Map<Prop,ReturnType<typeof debris>>()
  scene?:T.Scene
  ground?:(x:number,z:number)=>number
  onBreak?:(p:Prop)=>void
  tableDown([x,z]:readonly number[]){
    const state=this.states.get(damageKey({kind:'table',x,z}))
    return !!state&&mode('table',state.hit.power)==='fall'
  }
  surfaceAt(x:number,z:number,r:number){
    let best:Prop|undefined,d=Infinity
    for(const p of this.surfaces){
      const {width,angle}=p.front!
      const dx=x-p.x,dz=z-p.z,q=dx*dx+dz*dz
      if(q>=d||q>(width+3+r)**2)continue
      if(p.record){
        if(!detailBlocked(p.record,x,z,r))continue
      }else{
        const u=dx*Math.cos(angle)+dz*Math.sin(angle),v=dz*Math.cos(angle)-dx*Math.sin(angle)
        if(Math.abs(u)>width/2+.2||v<-.35||v>r+.35)continue
      }
      best=p;d=q
    }
    return best
  }
  private clearEffect(p:Prop){
    this.effects.get(p)?.dispose()
    this.effects.delete(p)
  }
  private pose(p:Prop,hit?:Strike,age=0){
    poseProp(p,hit,age)
    if(!hit){this.clearEffect(p);return}
    if(!this.scene||mode(p.kind,hit.power)==='shake')return
    let fx=this.effects.get(p)
    if(!fx){
      fx=debris(this.scene,p,hit,this.ground?.(p.x,p.z))
      this.effects.set(p,fx)
    }
    fx.frame(age)
  }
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
      if(p.front)this.surfaces.add(p)
      if(p.panel){
        const record=p.panel.record
        let row=panels.get(record)
        if(!row)panels.set(record,row=[])
        row.push(p)
      }
      const state=this.states.get(key)
      if(state&&state.start<=performance.now())this.pose(p,state.hit,(performance.now()-state.start)/1000)
    }
    return ()=>{
      for(const p of list){
        const key=damageKey(p)
        if(this.props.get(key)===p)this.props.delete(key)
        this.surfaces.delete(p)
        this.clearEffect(p)
        if(p.panel)panels.delete(p.panel.record)
      }
    }
  }
  strike(p:Prop,power:number,nx:number,nz:number){
    const {kind,x,z}=p
    const event:Strike={type:'strike',kind,x,z,power:Math.min(100,power),angle:Math.atan2(nx,-nz)}
    // The entire face should lie flat. A glancing impact tips it toward
    // the nearest face normal instead of burying one corner in the road.
    if(kind==='billboard'&&p.bearing!==undefined){
      const a=p.bearing,side=nx*Math.sin(a)-nz*Math.cos(a)>=0?1:-1
      event.angle=Math.atan2(side*Math.sin(a),side*Math.cos(a))
    }
    if(this.states.get(damageKey(p))?.hit.work==='up'){
      if(power<10)return false
      event.work='folded'
    }
    if(power>.35&&this.apply(event)&&mode(kind,power)!=='shake'){
      this.publish?.(event)
      if(reach(event)){
        let target:Prop|undefined,nearest=Infinity
        const force=secondary(event,p).power
        for(const candidate of this.props.values()){
          if(candidate.down||Math.abs(candidate.y-p.y)>2.5)continue
          const d=contactDistance(event,candidate)
          if(d>=nearest||mode(candidate.kind,force)==='shake')continue
          nearest=d;target=candidate
        }
        if(target){
          const next=secondary(event,target)
          if(this.apply(next))this.publish?.(next)
        }
      }
    }
    return !!p.down
  }
  apply(hit:Strike,settled=false){
    const key=damageKey(hit),now=performance.now()
    let old=this.states.get(key)
    // The relay no longer knew the earlier blow. It lies broken already, so nothing replays.
    if(this.stale.delete(key)&&old&&!accepts(old.hit,hit)){this.states.delete(key);old=undefined;settled=true}
    if(!accepts(old?.hit,hit))return false
    if(!old&&this.states.size>=512){
      const [spare]=this.stale.keys()
      if(spare===undefined)return false
      this.repair(spare)
    }
    const start=now+(settled?-2000:hit.via?590:0)
    this.states.set(key,{hit,start,settled,damaged:hit.work&&old?old.damaged:now,reacted:settled||!hit.via})
    const p=this.props.get(key)
    if(p){
      this.clearEffect(p)
      if(start<=now)this.pose(p,hit,settled?2:0)
      if(!settled&&!hit.work&&!hit.via&&mode(hit.kind,hit.power)!=='shake')this.onBreak?.(p)
      if(p.kind==='lamp'||p.kind==='tree')this.changed()
    }
    return true
  }
  // The relay's state after a short outage. What it does not know any more, as
  // after its restart, is mended out of sight rather than all at once.
  sync(hits:readonly Strike[]){
    const now=performance.now(),known=new Map(hits.map(hit=>[damageKey(hit),hit]))
    this.stale.clear()
    for(const [key,{hit}] of this.states)
      if(!known.has(key)&&mode(hit.kind,hit.power)!=='shake')this.stale.set(key,now+10000+Math.random()*8000)
    for(const [key,hit] of known){
      const old=this.states.get(key)?.hit
      if(old&&old.power===hit.power&&old.angle===hit.angle&&old.work===hit.work)continue
      this.states.delete(key)
      this.apply(hit,true)
    }
    this.managed=true
  }
  repair(key:string){
    this.stale.delete(key)
    if(!this.states.delete(key))return
    const p=this.props.get(key)
    if(p){this.pose(p);if(p.kind==='tree'||p.kind==='lamp')this.changed()}
  }
  reset(){
    for(const key of this.states.keys()){
      const prop=this.props.get(key)
      if(prop)this.pose(prop)
    }
    if(this.states.size)this.changed()
    this.states.clear()
    this.stale.clear()
    this.managed=false
  }
  snapshot(){
    return [...this.states.values()].filter(s=>mode(s.hit.kind,s.hit.power)!=='shake').map(s=>s.hit)
  }
  frame(player:{x:number,z:number}){
    if(!this.states.size)return
    const now=performance.now(),check=!this.managed&&now>=this.check
    if(check)this.check=now+1000
    for(const [key,due] of this.stale){
      const hit=this.states.get(key)?.hit,far=hit?Math.hypot(hit.x-player.x,hit.z-player.z):Infinity
      if(far>80||now>=due&&far>8)this.repair(key)
    }
    for(const [key,state] of this.states){
      const age=now-state.start,{hit}=state
      if(age<0)continue
      if(!state.settled){
        const p=this.props.get(key)
        if(age>=1200&&mode(hit.kind,hit.power)==='shake'){this.repair(key);continue}
        if(p){
          if(!state.reacted){
            state.reacted=true
            this.onBreak?.(p)
            if(p.kind==='tree')this.changed()
          }
          this.pose(p,hit,age/1000)
        }
        if(age>=1200)state.settled=true
      }
      if(check){
        const elapsed=now-state.damaged,stage=needsWork(hit)
        if(!repairs(hit,elapsed,[player],stage)||!repairs(hit,elapsed,this.neighbours?.()??[],stage))continue
        if(stage&&elapsed<600000){
          const work={...hit,via:undefined,work:'up'} as const
          if(this.apply(work,true))this.publish?.(work)
        }
        else this.repair(key)
      }
    }
  }
}
