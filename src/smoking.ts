import {tr} from './i18n.ts'
import type {Player} from './motion.ts'

// One cigarette, as timing only: Three.js, sound and buttons read this state.
// Lighting takes one hand. The cigarette waits at the lips while the hand
// brings the lighter, then the same hand comes back and takes it.
type Stage='out'|'light'|'hold'|'drag'|'flick'
export type SmokeCue='flint'|'inhale'|'exhale'|'flick'
const lightTime=3.9,dragTime=3.1,flickTime=.7
// Two and a half minutes untouched, about ten drags when smoked steadily.
const smoulder=1/150,perDrag=.075

const ramp=(t:number,a:number,b:number)=>{
  const k=Math.min(1,Math.max(0,(t-a)/(b-a)))
  return k*k*(3-2*k)
}
const hump=(t:number,a:number,b:number,c:number,d:number)=>ramp(t,a,b)*(1-ramp(t,c,d))

// Where nobody smokes, and why, so the button can say it.
export function noSmoking(p:Pick<Player,'drive'|'trip'|'seat'|'inClub'|'room'|'craft'|'swim'>){
  if(p.swim)return tr('У воді не покуриш')
  if(p.drive)return tr('Спершу вийдіть з авто')
  if(p.trip)return tr('У салоні не курять')
  if(p.craft?.active)return tr('Зараз руки зайняті')
  if(p.seat&&'rig' in p.seat)return tr('Спершу злізьте з гойдалки')
  if(p.seat)return tr('Спершу встаньте з-за столика')
  if(p.room)return tr('У приміщенні не курять')
  if(p.inClub)return tr('В ігротеці не курять')
}

export function smoking(cue:(name:SmokeCue)=>void=()=>{}){
  let stage:Stage='out',t=0,burn=0
  const go=(next:Stage)=>{stage=next;t=0}
  const passed=(was:number,at:number)=>was<at&&t>=at
  return {
    get stage(){return stage},
    get lit(){return stage!=='out'&&stage!=='flick'},
    // 0 is a fresh cigarette, 1 is burnt down to the filter.
    get burn(){return burn},
    // The hand between its rest at the side of the view and the mouth.
    get raise(){
      if(stage==='light')return t<2.6?hump(t,.3,.95,2,2.5):hump(t,2.6,3.05,3.15,3.8)
      if(stage==='drag')return hump(t,0,.7,1.65,2.4)
      return 0
    },
    get holding():'nothing'|'lighter'|'cigarette'{
      if(stage==='out')return 'nothing'
      if(stage==='light')return t<2.55?'lighter':t<3.08?'nothing':'cigarette'
      return stage==='flick'&&t>.24?'nothing':'cigarette'
    },
    // The empty hand rises from below the view and sinks back after the flick.
    get shown(){
      if(stage==='out')return 0
      if(stage==='light')return t<2.6?hump(t,.2,.75,2.05,2.55):ramp(t,2.6,2.95)
      return stage==='flick'?1-ramp(t,.32,flickTime):1
    },
    get wrist(){return stage==='flick'?hump(t,.06,.22,.26,.5):0},
    get lips(){return stage==='light'&&t<3.08},
    get lipsIn(){return ramp(t,0,.45)},
    get flame(){return stage==='light'?hump(t,1,1.08,1.9,2):0},
    get glow(){
      if(stage==='light')return Math.max(hump(t,1.25,1.6,2.1,2.9),.22*ramp(t,1.3,1.6))
      if(stage==='drag')return Math.max(.22,hump(t,.6,.95,1.5,2))
      return stage==='hold'?.22:0
    },
    get exhale(){return stage==='light'?hump(t,3.2,3.35,3.6,3.9):stage==='drag'?hump(t,1.95,2.1,2.7,3.05):0},
    use(){
      if(stage==='out'){burn=0;go('light')}
      else if(stage==='hold')go('drag')
      else return false
      return true
    },
    toss(){
      if(stage!=='hold'&&stage!=='drag')return false
      go('flick');cue('flick')
      return true
    },
    // Getting into a car or a chair puts it away without the gesture.
    stop(){if(stage!=='out')go('out')},
    frame(dt:number){
      if(stage==='out'||dt<=0)return
      const was=t
      t+=dt
      if(stage==='light'){
        if(passed(was,1))cue('flint')
        if(passed(was,1.3))cue('inhale')
        if(passed(was,3.2))cue('exhale')
        if(t>=lightTime)go('hold')
      }else if(stage==='drag'){
        if(passed(was,.65))cue('inhale')
        if(passed(was,1.95))cue('exhale')
        if(t>.65&&t<1.65)burn+=dt*perDrag
        if(t>=dragTime)go('hold')
      }else if(stage==='flick'&&t>=flickTime)go('out')
      if(stage!=='light')burn=Math.min(1,burn+dt*smoulder)
      if(stage==='hold'&&burn>=1){go('flick');cue('flick')}
    }
  }
}
export type Smoking=ReturnType<typeof smoking>
