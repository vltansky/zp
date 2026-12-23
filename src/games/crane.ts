import {random} from '../geography.ts'
import {clock} from './delivery.ts'
import type {Goals,Input,Result} from './types.ts'

// The quay frame: u along the wharf, v towards the water, y above the paving.
// Portal jib crane with level luffing: the rope pays out as the boom rises,
// so the load keeps its height while the radius changes.
export const crane={v:-6,foot:10,boom:22,near:8.5,far:20.5}
export const quay={edge:2,half:27,back:-15}
export const water=-2.8
export const barge={v:9.6,half:19,beam:4.7,hold:14,width:3.5,floor:-2.6,rim:-1.2}
export const bins=5

interface Box{u:number;v:number;tone:number}
export interface Shift{
  cargo:'container'|'scrap'|'sand'
  boxes:Box[]
  slots:{u:number;v:number}[]
  // Bulk cargo, in tonnes.
  target:number
  grab:number
  hour:number
  weather:string
  // Peak sideways push of a gust, m/s², and how fast swing dies by itself.
  wind:number
  damping:number
  limit:number
  gold:number
  seed:number
}
export const box={u:6.06,v:2.44,h:2.59}
export const pile={u:0,v:0,r:5}
export const heap={u:-14.5,v:-6}
export const shifts:readonly Shift[]=[
  {cargo:'container',seed:11,wind:0,damping:.3,hour:8,weather:'Clear',limit:270,gold:170,target:0,grab:0,
    boxes:[{u:-14.5,v:-3,tone:0},{u:-14.5,v:-7,tone:1},{u:14.5,v:-5,tone:2}],slots:[{u:0,v:9.6},{u:7,v:9.6},{u:-7,v:9.6}]},
  {cargo:'scrap',seed:23,wind:.34,damping:.24,hour:13,weather:'Overcast',limit:330,gold:225,target:16,grab:3.6,boxes:[],slots:[]},
  {cargo:'sand',seed:37,wind:.5,damping:.19,hour:18.5,weather:'Clear',limit:420,gold:290,target:30,grab:5.4,boxes:[],slots:[]}
]
export const goals=(s:Shift):Goals=>s.cargo==='container'?
  ['Поставити всі контейнери','Без ударів і з точністю до 45 см','Упоратися за '+clock(s.gold)]:
  ['Завантажити '+s.target+' т','Розсипати не більше 6 % і сипати рівно, без гори','Упоратися за '+clock(s.gold)]

export interface Load extends Box{y:number;state:'wait'|'held'|'done';slot?:number;miss:number}
export type CraneEvent='grab'|'far'|'high'|'swing'|'slot'|'place'|'bump'|'pour'|'empty'|'done'|'late'
const step=1/120
// Lighter than a real hoist by feel: the swing of a 20 m rope takes seven
// seconds instead of nine, which keeps a shift within a few minutes.
const gravity=14
const slew={v:.19,a:.12},luff={v:2.3,a:1.3},hoist={v:3.2,a:5}
const approach=(v:number,to:number,by:number)=>v+Math.max(-by,Math.min(by,to-v))
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
// A trimmed barge can still be badly loaded: one heap amidships strains the hull.
const trimLimit=.13,heapLimit=.45

export class Crane{
  shift:Shift
  elapsed=0
  // Slewing angle from straight out over the water, positive towards +u.
  phi=0;radius=14
  // Height of the hook, or of the top of a held container.
  hook=6
  // Horizontal position and speed of the hook.
  u:number;v:number;du=0;dv=0
  gust=0
  loads:Load[]
  held?:Load
  bucket=0
  pouring=false
  pileMass:number
  hold:number[]=Array(bins).fill(0)
  spilled=0
  bumps=0
  finished=false
  private vs=0;private vr=0;private vh=0
  private rest=0
  private quiet=0
  private events:CraneEvent[]=[]
  private noise:number[]
  constructor(shift:Shift){
    this.shift=shift
    this.loads=shift.boxes.map(b=>({...b,y:0,state:'wait',miss:0}))
    this.pileMass=shift.target*1.5
    const r=random(shift.seed)
    this.noise=Array.from({length:6},()=>r()*Math.PI*2)
    ;[this.u,this.v]=this.tip()
  }
  tip():[number,number]{return [this.radius*Math.sin(this.phi),crane.v+this.radius*Math.cos(this.phi)]}
  get tipHeight(){return crane.foot+Math.sqrt(crane.boom**2-(this.radius-2)**2)}
  get left(){return this.shift.limit-this.elapsed}
  get bulk(){return this.shift.cargo!=='container'}
  get loaded(){return this.hold.reduce((s,m)=>s+m,0)}
  // Signed offset of the cargo's centre along the hold, -1..1.
  get trim(){
    const m=this.loaded
    // The first grab always sits on one side. Weigh it against the full load.
    return m?this.hold.reduce((s,x,i)=>s+x*(i-(bins-1)/2)/((bins-1)/2),0)/Math.max(m,this.shift.target*.6):0
  }
  get uneven(){
    return Math.abs(this.trim)>trimLimit||Math.max(...this.hold)>heapLimit*Math.max(this.loaded,this.shift.target*.6)
  }
  get sway(){const [u,v]=this.tip();return Math.hypot(this.u-u,this.v-v)}
  get heapHeight(){return .35+2.1*Math.cbrt(Math.max(0,this.pileMass)/(this.shift.target*1.5||1))}

  // The first surface below a point: quay, hull rim, hold floor or water.
  private surface(u:number,v:number){
    if(v<quay.edge)return 0
    if(Math.abs(u)<barge.half&&Math.abs(v-barge.v)<barge.beam)
      return Math.abs(u)<barge.hold&&Math.abs(v-barge.v)<barge.width?barge.floor:barge.rim
    return water
  }
  // Highest support under the held container or the bare hook.
  support(u=this.u,v=this.v){
    if(!this.held){
      let y=this.surface(u,v)
      if(this.bulk){
        const d=Math.hypot(u-heap.u,v-heap.v)
        if(d<pile.r)y=Math.max(y,this.heapHeight*(1-d/pile.r)*.55)
      }else for(const l of this.loads)if(Math.abs(u-l.u)<box.u/2+.3&&Math.abs(v-l.v)<box.v/2+.3)y=Math.max(y,l.y+box.h)
      return y
    }
    let y=-Infinity
    for(const a of [-.5,-.25,0,.25,.5])for(const b of [-.5,0,.5])y=Math.max(y,this.surface(u+a*box.u,v+b*box.v))
    for(const l of this.loads)if(l!==this.held&&Math.abs(u-l.u)<box.u-.02&&Math.abs(v-l.v)<box.v-.02)y=Math.max(y,l.y+box.h)
    return y
  }
  private get bottom(){return this.held?this.hook-box.h:this.hook}

  // Fixed steps inside, so 20 and 120 frames per second swing alike.
  frame(dt:number,input:Input):CraneEvent[]{
    this.events=[]
    if(this.finished)return this.events
    this.rest+=Math.min(dt,.25)
    if(input.act)this.act()
    while(this.rest>=step-1e-9&&!this.finished){this.rest-=step;this.tick(input)}
    return this.events
  }
  private tick(input:Input){
    this.elapsed+=step
    if(this.left<=0){this.finished=true;this.events.push('late');return}
    // Seen from the cab, right is towards -u.
    this.vs=approach(this.vs,-clamp(input.x,-1,1)*slew.v,slew.a*step)
    this.vr=approach(this.vr,clamp(input.y,-1,1)*luff.v,luff.a*step)
    this.vh=approach(this.vh,clamp(input.lift,-1,1)*hoist.v,hoist.a*step)
    const phi=clamp(this.phi+this.vs*step,-2,2),radius=clamp(this.radius+this.vr*step,crane.near,crane.far)
    if(phi===this.phi)this.vs=0
    if(radius===this.radius)this.vr=0
    this.phi=phi;this.radius=radius
    const [tu,tv]=this.tip(),rope=Math.max(4,this.tipHeight-this.hook),w=Math.sqrt(gravity/rope)
    // Velocity of the boom tip: damping acts on the swing, not on the travel.
    const s=Math.sin(phi),c=Math.cos(phi),mu=this.vr*s+radius*this.vs*c,mv=this.vr*c-radius*this.vs*s
    const t=this.elapsed,n=this.noise
    this.gust=this.shift.wind*(.45+.3*Math.sin(t*.31+n[0])+.25*Math.sin(t*.83+n[1]))
    const k=2*this.shift.damping*w
    this.du+=(-w*w*(this.u-tu)-k*(this.du-mu)+this.gust*.8)*step
    this.dv+=(-w*w*(this.v-tv)-k*(this.dv-mv)-this.gust*.6)*step
    let u=this.u+this.du*step,v=this.v+this.dv*step
    // A sideways hit: the load meets something taller than its own bottom.
    this.quiet=Math.max(0,this.quiet-step)
    const top=this.support(u,v)
    if(top>this.bottom+.3){
      if(!this.quiet&&Math.hypot(this.du,this.dv)>.35){this.bumps++;this.quiet=1.2;this.events.push('bump')}
      this.du*=-.25;this.dv*=-.25;u=this.u;v=this.v
    }
    this.u=u;this.v=v
    const floor=this.support()+(this.held?box.h:0)
    // The hoist slows by itself just above the ground. A key has no half
    // pressure, so holding it down must still set the load down gently.
    if(this.hook-floor<1.5)this.vh=Math.max(this.vh,-1.1)
    this.hook=clamp(this.hook+this.vh*step,-3,9)
    if(this.hook<floor){
      this.hook=floor;this.vh=Math.max(0,this.vh)
      // Friction on the ground holds what stands on it.
      this.du*=.97;this.dv*=.97
    }
    if(this.pouring)this.pour()
    if(this.held){this.held.u=this.u;this.held.v=this.v;this.held.y=this.hook-box.h}
  }
  private pour(){
    const flow=Math.min(this.bucket,this.shift.grab*step/1.1)
    this.bucket-=flow
    if(Math.abs(this.v-barge.v)<barge.width&&Math.abs(this.u)<barge.hold){
      // A stream spreads over the neighbouring bay as well.
      const x=(this.u/barge.hold+1)/2*bins-.5,i=clamp(Math.floor(x),0,bins-1),f=clamp(x-i,0,1),j=Math.min(bins-1,i+1)
      this.hold[i]+=flow*(1-f);this.hold[j]+=flow*f
    }else this.spilled+=flow
    if(this.bucket<=1e-6){
      this.bucket=0;this.pouring=false;this.events.push('empty')
      if(this.loaded>=this.shift.target){this.finished=true;this.events.push('done')}
      // Spilled cargo goes back to the pile, so the shift stays winnable.
      else if(this.pileMass<this.shift.grab)this.pileMass+=this.shift.grab*2
    }
  }
  private act(){
    const speed=Math.hypot(this.du,this.dv),say=(e:CraneEvent)=>{this.events.push(e)}
    if(this.bulk){
      if(this.pouring)return
      if(this.bucket){
        // Too high and the wind takes it, so the grab has to come down.
        if(this.hook>3.4)return say('high')
        this.pouring=true;return say('pour')
      }
      const d=Math.hypot(this.u-heap.u,this.v-heap.v)
      if(d>pile.r*.75)return say('far')
      if(this.hook>this.support()+.7)return say('high')
      this.bucket=Math.min(this.pileMass,this.shift.grab*(1-.3*d/pile.r));this.pileMass-=this.bucket
      return say('grab')
    }
    if(!this.held){
      const l=this.loads.find(l=>l.state==='wait'&&Math.hypot(this.u-l.u,this.v-l.v)<1.1)
      if(!l)return say('far')
      if(this.hook>l.y+box.h+.8)return say('high')
      if(speed>1.3)return say('swing')
      this.held=l;l.state='held'
      this.hook=l.y+box.h
      return say('grab')
    }
    if(this.bottom>this.support()+.45)return say('high')
    if(speed>.7)return say('swing')
    const l=this.held,taken=new Set(this.loads.map(o=>o.slot))
    let slot=-1,miss=Infinity
    this.shift.slots.forEach((q,i)=>{
      const d=Math.hypot(this.u-q.u,this.v-q.v)
      if(!taken.has(i)&&d<miss){slot=i;miss=d}
    })
    // Back on the quay is allowed, anywhere else only inside a painted slot.
    if(miss>1.6){
      if(this.support()!==0||this.v>quay.edge-box.v/2)return say('slot')
      l.y=0;l.state='wait';this.held=undefined
      return
    }
    l.y=this.support();l.state='done';l.slot=slot;l.miss=miss;this.held=undefined
    say('place')
    if(this.loads.every(o=>o.state==='done')){this.finished=true;say('done')}
  }
  result():Result{
    const all=this.finished&&this.left>0,fast=all&&this.elapsed<=this.shift.gold,rows:[string,string][]=[['Час',clock(this.elapsed)]]
    if(this.bulk){
      const share=this.spilled/Math.max(.1,this.spilled+this.loaded)
      rows.push(['На баржі',this.loaded.toFixed(1).replace('.',',')+' т'],['Розсипано',Math.round(share*100)+' %'],['Насипано',this.uneven?'горою':'рівно'])
      return {met:[all,all&&share<=.06&&!this.uneven,fast],rows}
    }
    const miss=Math.max(0,...this.loads.map(l=>l.miss))
    rows.push(['Найбільша похибка',Math.round(miss*100)+' см'],['Удари',String(this.bumps)])
    return {met:[all,all&&miss<=.45&&!this.bumps,fast],rows}
  }
}
