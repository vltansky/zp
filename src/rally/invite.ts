// When an invitation may appear. Every kind of rally shares these rules, so more
// kinds do not mean more noise. The marker on the map is always there.
export type Wish='all'|'near'|'off'
export type View='card'|'line'
/** Nearer than this, the whole card is useful. */
export const near=400
/** Above this speed, in m/s, a far invitation waits. */
export const fast=17
const store='zp-invites'
const cardTime=20_000,lineTime=8000
// Far invitations come at most this often. Two ignored in a row give a longer quiet.
const lineGap=600_000,quietTime=1_800_000

type Told=(step:'shown'|'closed'|'ignored',view:View)=>void

export type Moment={
  near:boolean,fast:boolean
  // Something else has the screen, or there is no free place.
  busy:boolean,full:boolean
}

export class Invites{
  wish:Wish
  private id=0
  private view?:View
  private shown=0
  private seen=0
  // The player has answered this one, or its time is up.
  private done=false
  // Opened from the map. Stays until closed.
  private opened=false
  private lined=-Infinity
  private ignored=0
  private quiet=-Infinity
  private readonly told:Told
  // `told` reports what happened for the play metrics.
  constructor(told:Told=()=>{}){
    this.told=told
    this.wish=readWish()
  }
  keep(wish:string){
    this.wish=wish==='near'||wish==='off'?wish:'all'
    try{localStorage.setItem(store,this.wish)}catch{/* It holds until the page closes. */}
  }
  /** What to show now. Time counts only while the invitation is really on the screen. */
  look(id:number,now:number,m:Moment):View|undefined{
    if(id!==this.id){
      this.id=id
      this.view=undefined
      this.shown=0
      this.done=this.opened=false
    }
    const since=now-this.seen
    this.seen=now
    if(m.busy)return
    if(this.opened)return 'card'
    if(this.done||m.full||this.wish==='off')return
    if(!this.view){
      if(now<this.quiet)return
      if(m.near)this.view='card'
      else if(this.wish==='all'&&!m.fast&&now-this.lined>=lineGap){
        this.view='line'
        this.lined=now
      }else return
      this.told('shown',this.view)
      return this.view
    }
    this.shown+=Math.min(since,500)
    if(this.shown<(this.view==='card'?cardTime:lineTime))return this.view
    this.turnedDown('ignored',now)
  }
  close(now:number){
    if(this.opened){
      this.opened=false
      this.done=true
    }else if(!this.done&&this.view)this.turnedDown('closed',now)
  }
  private turnedDown(step:'closed'|'ignored',now:number){
    this.done=true
    this.told(step,this.view!)
    if(++this.ignored<2)return
    this.ignored=0
    this.quiet=now+quietTime
  }
  joined(){
    this.done=true
    this.opened=false
    this.ignored=0
    this.quiet=-Infinity
  }
  open(){this.opened=true}
}
function readWish():Wish{
  try{
    const kept=localStorage.getItem(store)
    return kept==='near'||kept==='off'?kept:'all'
  }catch{return 'all'}
}
