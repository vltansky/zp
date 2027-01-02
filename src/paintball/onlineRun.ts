import type {Job} from '../games/index.ts'
import type {Game,Run,Stage} from '../games/types.ts'
import {crowdSound} from '../fiveaside/crowdSound.ts'
import {tr} from '../i18n.ts'
import {paintControls} from './controls.ts'
import type {Lobby} from './lobby.ts'
import type {Mirror} from './mirror.ts'
import {gun,most,roundSeconds,type Tally} from './rules.ts'
import {aside,facing,goals,helpText,reward} from './run.ts'
import {paintScene,word} from './scene.ts'
import {matchShow,tallyRows,verdict,type Sight} from './show.ts'
import {matchLength} from './wire.ts'

// «Прапорець» with other people. The relay plays the match; this frame sends the
// stick, the aim and the trigger and shows what comes back.

const job:Job={id:'paintball-online',kind:'match',level:0,title:tr('Прапорець')}

function create(stage:Stage,lobby:Lobby):Run{
  const mine=lobby.status?.seat??0,round=lobby.status?.round,team:0|1=mine<most?0:1
  const {player:p,touch}=stage,view=paintScene(stage.world),controls=paintControls(touch,team),show=matchShow(view,crowdSound(()=>stage.audio?.()),mine,controls)
  stage.scene.add(view.group)
  aside(stage,mine)
  lobby.playing=true
  const began=performance.now()
  let seen:Mirror|undefined,finish=0,over=false,taken=false,idle=0,silent=0,score:[number,number]=[0,0],left=matchLength,tally:Tally={hits:0,painted:0,flags:0,shots:0},sight:Sight|undefined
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
    lobby.tell(step,detail,{...end&&{people:end.people},seconds:Math.round((performance.now()-began)/1000),hits:tally.hits,painted:tally.painted,flags:tally.flags,shots:tally.shots,hand:['mouse','touch','pad'].indexOf(controls.hand),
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
    card:result=>({eyebrow:tr('Прапорець · стадіон «Будівельник»'),leave:tr('Піти з поля'),
      title:!result?tr('Матч триває'):taken?tr('Ваше місце зайняли'):verdict(ours(),theirs())+' '+ours()+'–'+theirs(),
      ...result&&{vote:good=>{lobby.tell('vote',good?'good':'bad')}}}),
    frame(raw,input){
      const dt=Math.min(.1,raw),now=performance.now(),m=lobby.mirror
      if(seen&&seen!==m)collect()
      // The pause page may hide a few words of the relay. Give a reconnect its time too.
      silent=lost()||!m?.ready?silent+dt:0
      const end=ended()
      const result=()=>({met:reward(ours()>=theirs(),tally),rows:tallyRows(tally)})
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
      const s0=sight
      if(s0&&m.ready){
        const c=controls.read(dt,input.x,input.y,input.keys,s0.men[mine],s0.men)
        if(Math.hypot(c.u,c.v)<.1&&!c.fire)idle+=dt
        if(m.last?.p!==4)for(const row of m.steer(c,dt,now))lobby.steer(row)
      }
      const s=m.sight(now,dt)
      if(!s)return
      sight=s
      score=[s.score[0],s.score[1]];({tally}=m);left=matchLength-s.clock
      const due=m.due(now),audio=stage.audio?.(),me=s.men[mine],b=m.body
      show.fire(due.shots,me,audio);show.hear(due.happenings,s,me,audio)
      show.draw(s,dt,stage.camera);controls.load(b.ammo,b.refill?1-b.refill/gun.refill:0);controls.frame(dt,me.state!=='out')
      view.names(s.men,(lobby.status?.people??[]).filter(([i])=>i!==mine),name=>lobby.name(name))
    },
    hud(){
      return {left,line:word(0)+' '+score.join('–')+' '+word(1),
        meters:[{label:tr('Влучання'),text:String(tally.hits)},{label:tr('Раунд'),text:Math.max(0,Math.ceil(roundSeconds-(sight?.round??0)))+'\u00a0'+tr('с')}]}
    },
    look:(camera,dt)=>show.look(camera,sight,dt,stage.calm),
    probe:()=>({lobby,controls,view,show,get sight(){return sight},mine}),
    dispose(){
      if(!over&&lobby.playing){
        report('quit','left')
        if(!lost())lobby.ask('leave')
      }
      lobby.playing=false
      show.dispose();controls.dispose()
      p.yaw=facing;p.view=p.pitch=0
    }
  }
}
export const onlineGame=(lobby:Lobby):{job:Job,game:Game}=>({job,game:{goals,create:stage=>create(stage,lobby),help:helpText}})
