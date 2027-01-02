import {arenaPoint} from '../arenaPlan.ts'
import type {Job} from '../games/index.ts'
import type {Game,Run,Stage} from '../games/types.ts'
import {tr} from '../i18n.ts'
import {boardNames} from '../matchday/match.ts'
import type {Pastimes} from '../pastimes/index.ts'
import {fiveControls} from './controls.ts'
import {crowdSound} from './crowdSound.ts'
import {facing,type Lobby} from './lobby.ts'
import type {Mirror} from './mirror.ts'
import {side} from './rules.ts'
import {fiveScene} from './scene.ts'
import {matchShow,tallyRows,verdict} from './show.ts'
import {matchLength} from './wire.ts'

// Five-a-side with other people. The relay plays the match; this frame sends the
// stick and the buttons and shows what comes back.

const job:Job={id:'five-online',kind:'match',level:0,title:tr('5 на 5')}

function create(stage:Stage,lobby:Lobby,pastimes:Pastimes):Run{
  const mine=lobby.status?.seat??4,round=lobby.status?.round,team=mine<side?0:1
  const {player:p,touch}=stage,view=fiveScene(),controls=fiveControls(touch),show=matchShow(view,crowdSound(()=>stage.audio?.()),mine)
  stage.scene.add(view.group)
  pastimes.close('arena')
  p.drive=false
  ;[p.x,p.z]=arenaPoint(-36.5,(mine-4)*1.4)
  p.y=stage.world.ground(p.x,p.z,undefined,true)
  p.speed=p.side=0;p.yaw=facing
  lobby.playing=true
  const began=performance.now()
  let seen:Mirror|undefined,finish=0,over=false,taken=false,idle=0,silent=0,score:[number,number]=[0,0],left=matchLength,tally={goals:0,assists:0,tackles:0,saves:0,passes:0}
  const sum={rtt:0,answers:0,gap:0,fix:0,fixes:0}
  /** Every reconnect has its own mirror, the report has one line. */
  function collect(){
    const m=seen?.meter
    if(!m)return
    sum.rtt+=m.rtt;sum.answers+=m.answers;sum.fix+=m.fix;sum.fixes+=m.fixes;sum.gap=Math.max(sum.gap,m.gap)
    seen=undefined
  }
  const ours=()=>score[team],theirs=()=>score[1-team]
  function report(step:string,detail:string){
    collect()
    const end=ended()
    lobby.tell(step,detail,{...end&&{people:end.people},seconds:Math.round((performance.now()-began)/1000),goals:tally.goals,assists:tally.assists,passes:tally.passes,tackles:tally.tackles,
      ours:ours(),theirs:theirs(),idle_s:Math.round(idle),rtt_ms:sum.answers?Math.round(sum.rtt/sum.answers):0,gap_ms:Math.round(sum.gap),fix_cm:sum.fixes?Math.round(sum.fix/sum.fixes*1000)/10:0})
  }
  lobby.tell('start',lobby.status?.score?.some(Boolean)||(lobby.status?.left??matchLength)<matchLength-5?'late':'kickoff')
  /** The place is no longer mine: I was idle, or the relay started over. */
  const lost=()=>!over&&(lobby.status?.round!==round||lobby.status?.seat!==mine)
  /** The final score, kept by the lobby: a slow page or an open menu may see it long after the relay forgot the match. */
  const ended=()=>lobby.ended?.round===round?lobby.ended:undefined
  return {
    captures:true,panel:controls.panel,
    again(){lobby.ask('join')},
    card:result=>({eyebrow:tr('Славутич-Арена · 5 на 5'),leave:tr('Піти з поля'),
      title:!result?tr('Матч триває'):taken?tr('Ваше місце зайняли'):verdict(ours(),theirs())+' '+ours()+'–'+theirs(),
      ...result&&{vote:good=>{lobby.tell('vote',good?'good':'bad')}}}),
    frame(raw,input){
      const dt=Math.min(.1,raw),now=performance.now(),m=lobby.mirror
      if(seen&&seen!==m)collect()
      // The pause page may hide a few words of the relay. Give a reconnect its time too.
      silent=lost()||!m?.ready?silent+dt:0
      const end=ended()
      const result=()=>({met:[ours()>=theirs(),false,false] as [boolean,boolean,boolean],rows:tallyRows(tally)})
      if(end){
        finish||=now
        if(lost()||now-finish>2200){
          ;({score,tally}=end)
          over=true
          lobby.matches++
          report('finish',ours()>theirs()?'won':ours()<theirs()?'lost':'draw')
          return result()
        }
      }else if(silent>(lost()?.5:25)){
        taken=lost()
        over=true
        report('quit',taken?'lost':'silent')
        return result()
      }
      if(!m)return
      seen=m
      const owner=m.last?.o??-1
      const c=controls.read(dt,input.x,input.y,input.keys,team,owner===mine?'me':owner>=0&&(owner<side?0:1)===team?'mate':'other')
      if(Math.hypot(c.u,c.v)<.1&&!c.pass&&!c.tackle&&!c.shoot)idle+=dt
      if(m.last?.p!==4)for(const row of m.steer(c,dt,now))lobby.steer(row)
      const s=m.sight(now,dt)
      if(!s)return
      ;({score}=s);({tally}=m);left=matchLength-s.clock
      show.draw(s,dt);show.hear(m.happenings(),s,s.men[mine],stage.audio?.(),tally,controls);show.roar(m.cheers());controls.frame(dt)
      view.names(s.men,(lobby.status?.people??[]).filter(([i])=>i!==mine),name=>lobby.name(name))
    },
    hud(){
      const k=lobby.mirror?.stamina??1
      return {left,line:tr(boardNames[0])+' '+score.join('–')+' '+tr(boardNames[1]),
        meters:[{label:tr('Сили'),value:k,low:k<.25},{label:tr('Голи'),text:String(tally.goals)},{label:tr('Паси'),text:String(tally.passes)}]}
    },
    look:(camera,dt)=>show.look(camera,dt,stage.calm),
    probe:()=>lobby,
    dispose(){
      if(!over&&lobby.playing){
        report('quit','left')
        if(!lost())lobby.ask('leave')
      }
      lobby.playing=false
      show.dispose();controls.dispose()
      pastimes.close()
      p.yaw=facing;p.view=p.pitch=0
    }
  }
}
export const onlineGame=(lobby:Lobby,pastimes:Pastimes):{job:Job,game:Game}=>({job,game:{
  goals:()=>['','',''],
  create:stage=>create(stage,lobby,pastimes),
  help:touch=>touch?tr('Джойстик до краю — біг. «Пас» без м’яча просить передачу. «Удар» тримайте для сили, без м’яча це відбір.')
    :tr('WASD рухає, Shift біг. E — пас або «дай мені». Пробіл — удар, тримайте для сили; без м’яча це відбір.')
}})
