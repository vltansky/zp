import {arenaPoint,arenaTilt} from '../arenaPlan.ts'
import type {Job} from '../games/index.ts'
import type {Game,Run,Stage} from '../games/types.ts'
import {tr} from '../i18n.ts'
import {boardNames} from '../matchday/match.ts'
import type {Pastimes} from '../pastimes/index.ts'
import {bot} from './bots.ts'
import {fiveControls} from './controls.ts'
import {crowdSound} from '../modes/crowdSound.ts'
import {Match,side,step,type Input} from './rules.ts'
import {fiveScene} from './scene.ts'
import {matchShow,tallyRows,verdict,type Sight} from './show.ts'

// Five-a-side on the arena for one person, bots in the other nine places.
// The rules know nothing of this file; docs/five-a-side.md.

const job:Job={id:'five-a-side',kind:'match',level:0,title:tr('5 на 5')}
const mix=(a:number,b:number,k:number)=>a+(b-a)*k
/** The person plays forward for the home side. */
const team=0 as const,mine=team*side+4
/** The touchline where one's own body waits. */
const bench:[number,number]=[-36.5,0]

function create(stage:Stage,pastimes:Pastimes):Run{
  const {player:p,touch}=stage,view=fiveScene(),controls=fiveControls(touch),crowd=crowdSound(()=>stage.audio?.())
  stage.scene.add(view.group)
  pastimes.close('arena')
  ;[p.x,p.z]=arenaPoint(...bench)
  p.y=stage.world.ground(p.x,p.z,undefined,true)
  p.speed=p.side=0
  const show=matchShow(view,crowd,mine)
  let match:Match,before:Float32Array,spare=0,lowest=1,finish=0
  const pending:Input={u:0,v:0,sprint:false,pass:false,tackle:false,shoot:0}
  const where=()=>{match.men.forEach((m,i)=>{before[i*2]=m.u;before[i*2+1]=m.v});before.set([match.ball.u,match.ball.v,match.ball.h],side*4)}
  function restart(){
    match=new Match({seed:Math.random()*2**31|0,bots:bot})
    match.seat(mine,true)
    before=new Float32Array(side*4+3)
    where();spare=0;finish=0
    pending.pass=pending.tackle=false;pending.shoot=0
    controls.release();show.fresh();show.draw(sight(1),0)
  }
  /** Between the last two steps. */
  function sight(k:number):Sight{
    const b=match.ball
    return {men:match.men.map((m,i)=>({...m,u:mix(before[i*2],m.u,k),v:mix(before[i*2+1],m.v,k),kick:match.time-m.kicked})),
      ball:{u:mix(before[side*4],b.u,k),v:mix(before[side*4+1],b.v,k),h:mix(before[side*4+2],b.h,k)},
      owner:match.owner,last:match.last,phase:match.phase,clock:match.clock,score:match.score,lastGoal:match.lastGoal}
  }
  restart()
  return {
    captures:true,restart,panel:controls.panel,
    card:result=>{
      const [a,b]=match.score
      return {eyebrow:tr('Славутич-Арена · 5 на 5'),leave:tr('Піти з поля'),
        title:(result?verdict(a,b):tr('Пауза'))+' '+a+'–'+b}
    },
    frame(raw,input){
      const dt=Math.min(.1,raw),me=match.men[mine],owner=match.owner===undefined?undefined:match.men[match.owner]
      const c=controls.read(dt,input.x,input.y,input.keys,team,owner===me?'me':owner?.team===team||match.meant===mine?'mate':'other')
      Object.assign(pending,{u:c.u,v:c.v,sprint:c.sprint})
      // A press between two steps still counts.
      pending.pass||=c.pass;pending.tackle||=c.tackle;pending.shoot||=c.shoot
      spare+=dt
      while(spare>=step){
        spare-=step
        where()
        const inputs:(Input|undefined)[]=[]
        inputs[mine]=pending
        match.advance(inputs)
        pending.pass=pending.tackle=false;pending.shoot=0
      }
      const now=sight(spare/step)
      show.draw(now,dt);show.hear(match.happenings.splice(0),now,me,stage.audio?.(),me.tally,controls);controls.frame(dt)
      lowest=Math.min(1,me.stamina)
      if(match.phase!=='full'||(finish+=dt)<2.2)return
      const t=me.tally,[a,b]=match.score
      return {met:[a>=b,t.goals+t.assists>0,t.tackles>=3],rows:tallyRows(t)}
    },
    hud(){
      const me=match.men[mine]
      return {left:match.length-match.clock,line:tr(boardNames[0])+' '+match.score.join('–')+' '+tr(boardNames[1]),
        meters:[{label:tr('Сили'),value:lowest,low:lowest<.25},{label:tr('Голи'),text:String(me.tally.goals)},{label:tr('Паси'),text:String(me.tally.passes)}]}
    },
    look:(camera,dt)=>show.look(camera,dt,stage.calm),
    probe:()=>match,
    dispose(){
      show.dispose();controls.dispose()
      pastimes.close()
      p.yaw=Math.PI/2-arenaTilt;p.view=p.pitch=0
    }
  }
}
export const fiveaside=(pastimes:Pastimes):{job:Job,game:Game}=>({job,game:{
  goals:()=>[tr('Не програти'),tr('Забити або віддати гольову'),tr('Три відбори')],
  create:stage=>create(stage,pastimes),
  help:touch=>touch?tr('Джойстик до краю — біг. «Пас» без м’яча просить передачу. «Удар» тримайте для сили, без м’яча це відбір.')
    :tr('WASD рухає, Shift біг. E — пас або «дай мені». Пробіл — удар, тримайте для сили; без м’яча це відбір.')
}})
