import {clamp} from '../geography.ts'
import {tr} from '../i18n.ts'

// Fish of the Dnipro at Zaporizhzhia. Weights are the usual ones for a rod
// from the bank, how often each bites is estimated for the game.
export interface Fish{id:string;name:string;least:number;most:number;often:number;winter:number;night:number;fight:number}
const fish=(id:string,name:string,least:number,most:number,often:number,winter:number,night:number,fight:number):Fish=>({id,name,least,most,often,winter,night,fight})
export const kinds:readonly Fish[]=[
  fish('bleak',tr('Верховодка'),15,60,16,.2,.3,.15),
  fish('roach',tr('Плітка'),80,600,22,1,.6,.25),
  fish('goby',tr('Бичок'),30,140,16,.5,1,.15),
  fish('perch',tr('Окунь'),70,900,16,1.3,.2,.4),
  fish('crucian',tr('Карась'),150,1300,18,.05,.6,.4),
  fish('bream',tr('Лящ'),500,3200,11,.8,1.5,.55),
  fish('zander',tr('Судак'),700,4500,6,1,2.6,.75),
  fish('pike',tr('Щука'),800,6500,5,1.2,.2,.85),
  // Carp and catfish hardly feed in cold water.
  fish('carp',tr('Короп'),1200,8000,4,.02,1.2,.9),
  fish('catfish',tr('Сом'),2500,19000,2,0,3,1)
]
export const boot:Fish=fish('boot',tr('Гумовий чобіт'),900,900,1.5,1,1,.1)
export interface Water{winter:boolean;night:boolean}
/** Night for the fish, from one hour to the other. */
export const dusk=20,dawn=6
export const nightWater=(hour:number)=>hour<dawn||hour>=dusk
const all=[...kinds,boot],share=(f:Fish,w:Water)=>f.often*(w.winter?f.winter:1)*(w.night?f.night:1)
const total=(w:Water)=>all.reduce((s,f)=>s+share(f,w),0)
/** What part of all bites in this water is this fish, 0 to 1. */
export const chance=(f:Fish,w:Water)=>share(f,w)/total(w)
export function bites(w:Water,random=Math.random){
  let left=random()*total(w),kind=all[0]
  for(const f of all){kind=f;if((left-=share(f,w))<0)break}
  // Big ones are rare: the weight leans towards the small end.
  const grams=Math.round((kind.least+(kind.most-kind.least)*random()**2.6)/10)*10||kind.least
  return {kind,grams}
}

export type Stage='idle'|'flight'|'wait'|'bite'|'fight'
export type News='splash'|'bite'|'missed'|'early'|'hooked'|'snapped'|'off'|'caught'
/** One cast, from the throw to the fish in the bucket. Distances are metres of line. */
export class Cast{
  stage:Stage='idle'
  far=0
  reach=0
  tension=0
  time=0
  pulling=false
  // The float under the surface, 0 to 1.
  sunk=0
  hooked?:{kind:Fish;grams:number}
  private left=0
  private nibble=0
  private run=0
  private slack=0
  private readonly random:()=>number
  private readonly strong:boolean
  /** `strong` is a better line and reel from the shop. */
  constructor(strong=false,random:()=>number=Math.random){this.strong=strong;this.random=random}
  get active(){return this.stage!=='idle'}
  cast(far:number){
    this.stage='flight';this.time=0;this.far=this.reach=far
    this.tension=this.sunk=this.slack=0;this.hooked=undefined
  }
  reel(){this.stage='idle';this.tension=this.sunk=0;this.pulling=false;this.hooked=undefined}
  /** The action key while the float is out. */
  strike():News|undefined{
    if(this.stage==='bite'){
      this.stage='fight';this.run=.6;this.slack=0;this.tension=.35
      return 'hooked'
    }
    if(this.stage==='wait'){this.reel();return 'early'}
  }
  step(dt:number,w:Water):News|undefined{
    this.time+=dt
    if(this.stage==='flight'){
      if(this.time<.85)return
      this.stage='wait';this.left=4+this.random()*9;this.nibble=this.left-1.6
      return 'splash'
    }
    if(this.stage==='wait'){
      this.left-=dt
      // A careful fish touches the bait first. Striking now is too early.
      this.sunk=this.left<this.nibble&&this.left>this.nibble-.5?.3*Math.abs(Math.sin(this.time*13)):0
      if(this.left>0)return
      this.stage='bite';this.left=1.35;this.hooked=bites(w,this.random)
      return 'bite'
    }
    if(this.stage==='bite'){
      this.left-=dt;this.sunk=clamp(1.2-Math.abs(this.left-.7),.55,1)
      if(this.left>0)return
      this.stage='wait';this.left=4+this.random()*8;this.nibble=this.left-1.6;this.sunk=0;this.hooked=undefined
      return 'missed'
    }
    if(this.stage!=='fight')return
    const {kind,grams}=this.hooked!,might=kind.fight*(.7+.3*(grams-kind.least)/(kind.most-kind.least||1))
    this.run-=dt
    // Runs and rests by turns. The fish tires as the line comes in.
    const running=this.run>0
    if(this.run<-1.3)this.run=.5+this.random()*1.1*(.4+might)
    // Tension settles where the hand and the fish balance. A small one can be
    // reeled straight in, a pike breaks the line unless it is given its run.
    const load=(this.pulling?.36+might*(running?1.05:.42):running?.5*might:0)*(this.strong?.82:1)
    this.tension=clamp(this.tension+(load-this.tension)*Math.min(1,dt*1.7),0,1)
    this.far=clamp(this.far+(this.pulling?-(running?.8:2.5)*(1-.45*might):running?1.5*might:0)*dt,0,this.reach+8)
    this.sunk=1
    // A fish left alone shakes the hook out, on a slack line sooner.
    this.slack=this.pulling?0:this.slack+dt*(this.tension<.04?1:.35)
    if(this.tension>=.97){this.reel();return 'snapped'}
    if(this.slack>2.2){this.reel();return 'off'}
    if(this.far<=1.6){this.stage='idle';this.pulling=false;return 'caught'}
  }
}
export const weight=(grams:number,decimal:(s:string)=>string=s=>s)=>grams<1000?grams+tr(' г'):decimal((grams/1000).toFixed(1))+tr(' кг')
