import type {Job} from '../games/index.ts'
import type {Game,Run,Stage} from '../games/types.ts'
import {crowdSound} from '../fiveaside/crowdSound.ts'
import {tr} from '../i18n.ts'
import {bot} from './bots.ts'
import {paintControls} from './controls.ts'
import {field,fieldPoint,fieldTurn} from './field.ts'
import {gun,Match,most,quiet,step,type Input} from './rules.ts'
import {paintScene,word} from './scene.ts'
import {matchShow,tallyRows,verdict,type Sight} from './show.ts'

// «Прапорець» for one person, bots in the other places. The rules know nothing of
// this file; docs/paintball.md.

const job:Job={id:'paintball',kind:'match',level:0,title:tr('Прапорець')}
const mix=(a:number,b:number,k:number)=>a+(b-a)*k
/** One's own body waits behind the net, beside the own start. */
export function aside(stage:Stage,place=0){
  const {player:p}=stage
  ;[p.x,p.z]=fieldPoint(-field.half+2+place*1.1,field.side+2)
  p.y=stage.world.ground(p.x,p.z)
  p.drive=false;p.speed=p.side=0;p.yaw=facing
}
/** From there to the middle of the field. */
export const facing=fieldTurn
export const helpText=(touch:boolean)=>touch?tr('Лівий палець ходить, правий цілиться. «Авто-вогонь» стріляє сам, коли ціль у колі. Одне влучання — і ви на старті.')
  :tr('WASD рухає, миша цілиться, клацання або Пробіл стріляє, R досипає кульок. Одне влучання — і ви на старті.')
export const goals=()=>[tr('Не програти'),tr('Донести прапорець'),tr('Десять влучань')] as [string,string,string]
export const reward=(won:boolean,t:{flags:number,hits:number}):[boolean,boolean,boolean]=>[won,t.flags>0,t.hits>=10]

function create(stage:Stage):Run{
  const mine=0,team=0 as const,{touch}=stage,view=paintScene(stage.world),controls=paintControls(touch,team),show=matchShow(view,crowdSound(()=>stage.audio?.()),mine,controls)
  stage.scene.add(view.group)
  aside(stage)
  let match:Match,before=new Float32Array(most*4),spare=0,finish=0,sight:Sight
  let pending:Input={...quiet}
  const where=()=>match.men.forEach((m,i)=>{before[i*2]=m.u;before[i*2+1]=m.v})
  function restart(){
    match=new Match({seed:Math.random()*2**31|0,bots:bot})
    match.seat(mine,true)
    where();spare=finish=0;pending={...quiet}
    controls.release();controls.face(0)
    sight=now(1)
  }
  /** Between the last two steps. */
  function now(k:number):Sight{
    const f=match.flag,men=match.men.map((m,i)=>{
      const far=Math.hypot(m.u-before[i*2],m.v-before[i*2+1])>1
      return {...m,u:far?m.u:mix(before[i*2],m.u,k),v:far?m.v:mix(before[i*2+1],m.v,k)}
    }),carrier=men[f.holder]
    return {men,flag:{u:carrier?.u??f.u,v:carrier?.v??f.v,holder:f.holder},phase:match.phase,clock:match.clock/60,round:match.round/60,score:match.score}
  }
  restart()
  const hits=(t:number)=>match.men.reduce((n,m)=>n+(m.team===t?m.tally.hits:0),0)
  return {
    captures:true,restart,panel:controls.panel,
    card:result=>{
      const [a,b]=match.score
      return {eyebrow:tr('Прапорець · стадіон «Будівельник»'),leave:tr('Піти з поля'),title:(result?verdict(a,b,hits(0)-hits(1)):tr('Пауза'))+' '+a+'–'+b,goals:goals()}
    },
    frame(raw,input){
      const dt=Math.min(.1,raw),me=match.men[mine]
      const c=controls.read(dt,input.x,input.y,input.keys,sight.men[mine],sight.men)
      // A press between two steps still counts.
      pending={...c,refill:c.refill||pending.refill,fire:c.fire||spare<step&&pending.fire}
      spare+=dt
      let fired=false
      while(spare>=step){
        spare-=step;fired=true
        where()
        match.advance([pending])
        pending.refill=false
      }
      if(fired)pending.fire=false
      sight=now(spare/step)
      const audio=stage.audio?.()
      show.fire(match.shots.splice(0),me,audio);show.hear(match.happenings.splice(0),sight,me,audio)
      show.draw(sight,dt,stage.camera)
      controls.load(me.ammo,me.refill?1-me.refill/gun.refill:0);controls.frame(dt,me.state!=='out')
      if(match.phase!=='full'||(finish+=dt)<2.2)return
      return {met:reward(match.winner!==1,me.tally),rows:tallyRows(me.tally)}
    },
    hud(){
      const t=match.men[mine].tally
      return {left:match.left,line:word(0)+' '+match.score.join('–')+' '+word(1),
        meters:[{label:tr('Влучання'),text:String(t.hits)},{label:tr('Раунд'),text:Math.max(0,Math.ceil(75-match.round/60))+'\u00a0'+tr('с')}]}
    },
    look:(camera,dt)=>show.look(camera,sight,dt,stage.calm),
    probe:()=>({match,controls,view,show}),
    dispose(){show.dispose();controls.dispose();Object.assign(stage.player,{yaw:facing,view:0,pitch:0})}
  }
}
export const paintball=():{job:Job,game:Game}=>({job,game:{goals,create,help:helpText}})
