import {keyDrive} from './joystick.ts'
import type {Player} from './motion.ts'

// Initial steering input, seconds to full lock, and how much to unwind
// during a handbrake slide. Garage order. The Tavria keeps its quick turn-in.
const response=[
  [.90,.13,.13], // 2107, unwinds little so the slide stays wide
  [.96,.09,.32], // 2109, quick and planted
  [1,0,.25],     // Tavria
  [.72,.24,.39], // Nexia, steady on the avenue
  [.84,.16,.19], // 968M
  [.93,.07,.29], // 965, short wheelbase
  [.82,.17,.35]  // Lanos, softer than the 2109
] as const

type Edge={code:string;down:boolean;time:number}
type Step=(dt:number,f:number,s:number,fast:boolean,brake:boolean)=>void|boolean

// DOM event timestamps and requestAnimationFrame use the same time origin.
// Keep a snapshot only while the simulated keys trail the live HUD/shortcut set.
export class KeyboardDrive{
  private pending:Edge[]=[]
  private prior=new Set<string>()
  private turn=0
  private counter=0
  private held=0

  // Called before updating the live keys. Ignore repeats and unrelated actions.
  change(keys:ReadonlySet<string>,e:Pick<KeyboardEvent,'code'|'timeStamp'>,down:boolean){
    const {code,timeStamp}=e
    if(keys.has(code)===down||!/^(Key[WASD]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right))$/.test(code))return
    if(!this.pending.length)this.prior=new Set(keys)
    this.pending.push({code,down,time:timeStamp})
  }

  clear(){
    this.pending.length=0
    this.prior.clear()
    this.turn=this.counter=this.held=0
  }

  // A short opposite key press catches the slide. Keep holding to cross
  // through centre and start a new bend at full lock.
  private steer(p:Player,s:number,brake:boolean,dt:number){
    if(!p.sport||p.speed<8||!s||brake||p.impactDelay>0){
      this.turn=this.counter=this.held=0
      return s
    }
    if(s*this.turn<=0)this.turn=0
    this.turn+=s*dt
    if(s!==this.counter){
      this.counter=this.held=0
      if(s*p.side>1&&p.slip>.18)this.counter=s
    }
    if(this.counter){
      this.held+=dt
      return s*(.56+.44*Math.min(1,Math.max(0,(this.held-.1)/.14)))
    }
    // Ease off full lock as the rear swings out. Leave normal turns and
    // handbrake entry alone. A key can now hold a bend like a partial stick.
    const slide=Math.min(1,Math.max(0,(-s*p.side/p.speed-.16)/.2))
    const [initial,rise,unwind]=response[p.model]
    const lock=rise?initial+(1-initial)*Math.min(1,Math.abs(this.turn)/rise):1
    return s*lock*(1-unwind*slide*Math.min(1,p.slip/.5))
  }

  private span(p:Player,keys:ReadonlySet<string>,seconds:number,step:Step){
    if(seconds<=0)return
    const {f,s,fast}=keyDrive(keys),brake=keys.has('Space')
    const n=Math.ceil(seconds*100),dt=seconds/n
    for(let i=0;i<n;i++){
      if(step(dt,f,this.steer(p,s,brake,dt),fast,brake)===false)return false
    }
  }

  frame(p:Player,keys:ReadonlySet<string>,now:number,dt:number,step:Step){
    // A stalled frame simulates only its capped tail. Older events establish
    // the starting state, and edges newer than this frame wait for the next.
    if(!this.pending.length){this.span(p,keys,dt,step);return}
    let cursor=now-dt*1000
    while(this.pending.length){
      const edge=this.pending[0]
      if(edge.time>now)break
      const end=Math.max(cursor,edge.time)
      if(this.span(p,this.prior,(end-cursor)/1000,step)===false){this.clear();return}
      if(edge.down)this.prior.add(edge.code)
      else this.prior.delete(edge.code)
      this.pending.shift()
      cursor=end
    }
    this.span(p,this.prior,(now-cursor)/1000,step)
  }
}
