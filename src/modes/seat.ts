import {arenaPoint,arenaTilt} from '../arenaPlan.ts'
import type {Stage} from '../games/types.ts'
import type {Lobby} from './lobby.ts'
import type {ModeMirror} from './page.ts'

/** Facing the pitch from the touchline. */
const facing=Math.PI/2-arenaTilt

// My place in the relay's match, from the walk to the touchline to the one line of
// the report. The same for every mode: only the numbers of `sums` are its own.
export function onlineSeat<M extends ModeMirror>(stage:Stage,lobby:Lobby<M>,o:{side:number,spot:number,late:boolean,sums(tally:M['tally']):Record<string,number>}){
  const {status}=lobby,mine=status?.seat??o.spot,round=status?.round,team:0|1=mine<o.side?0:1,p=stage.player
  p.drive=false
  ;[p.x,p.z]=arenaPoint(-36.5,(mine-o.spot)*1.4)
  p.y=stage.world.ground(p.x,p.z,undefined,true)
  p.speed=p.side=0;p.yaw=facing
  lobby.playing=true
  const began=performance.now(),sum={rtt:0,answers:0,gap:0,fix:0,fixes:0}
  let seen:M|undefined,finish=0,over=false,taken=false,silent=0
  /** Every reconnect has its own mirror, the report has one line. */
  function collect(){
    const m=seen?.meter
    if(!m)return
    sum.rtt+=m.rtt;sum.answers+=m.answers;sum.fix+=m.fix;sum.fixes+=m.fixes;sum.gap=Math.max(sum.gap,m.gap)
    seen=undefined
  }
  /** The place is no longer mine: I was idle, or the relay started over. */
  const lost=()=>!over&&(lobby.status?.round!==round||lobby.status?.seat!==mine)
  /** The final score, kept by the lobby: a slow page or an open menu may see it long after the relay forgot the match. */
  const ended=()=>lobby.ended?.round===round?lobby.ended:undefined
  const seat={
    mine,team,score:[0,0] as [number,number],tally:undefined as M['tally']|undefined,idle:0,
    get ours(){return seat.score[team]},get theirs(){return seat.score[1-team]},
    /** Somebody else has my place now. */
    get taken(){return taken},
    /** Call it every frame. True once, when there is nothing left to play. */
    frame(dt:number,now:number){
      const m=lobby.mirror
      if(seen&&seen!==m)collect()
      // The pause page may hide a few words of the relay. Give a reconnect its time too.
      silent=lost()||!m?.ready?silent+dt:0
      const end=ended()
      if(end){
        finish||=now
        if(lost()||now-finish>2200){
          seat.score=end.score;seat.tally=end.tally
          over=true
          lobby.matches++
          report('finish',seat.ours>seat.theirs?'won':seat.ours<seat.theirs?'lost':'draw')
          return true
        }
      }else if(silent>(lost()?.5:25)){
        taken=lost()
        over=true
        report('quit',taken?'lost':'silent')
        return true
      }
      if(m)seen=m
      return false
    },
    dispose(){
      if(!over&&lobby.playing){
        report('quit','left')
        if(!lost())lobby.ask('leave')
      }
      lobby.playing=false
      p.yaw=facing;p.view=p.pitch=0
    }
  }
  function report(step:string,detail:string){
    collect()
    const end=ended()
    lobby.tell(step,detail,{...end&&{people:end.people},seconds:Math.round((performance.now()-began)/1000),...seat.tally?o.sums(seat.tally):{},
      ours:seat.ours,theirs:seat.theirs,idle_s:Math.round(seat.idle),rtt_ms:sum.answers?Math.round(sum.rtt/sum.answers):0,gap_ms:Math.round(sum.gap),fix_cm:sum.fixes?Math.round(sum.fix/sum.fixes*1000)/10:0})
  }
  lobby.tell('start',o.late?'late':'kickoff')
  return seat
}
