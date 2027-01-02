import type {Job} from '../games/index.ts'
import type {Game,Run,Stage} from '../games/types.ts'
import {tr} from '../i18n.ts'
import type {Lobby} from '../modes/lobby.ts'
import {modePanel,steering} from '../modes/panel.ts'
import {onlineSeat} from '../modes/seat.ts'
import type {Pastimes} from '../pastimes/index.ts'
import type {Mirror} from './mirror.ts'
import {frozenAt,reload,roundSeconds,side,toward} from './rules.ts'
import {fightShow,teams} from './show.ts'

// The snow fight for somebody in it: one stick and one button. Up on the stick is
// always towards the other side, as the camera looks.

const job:Job={id:'snowfight-online',kind:'match',level:0,title:tr('Сніговий бій')}

function create(stage:Stage,lobby:Lobby<Mirror>,pastimes:Pastimes):Run{
  pastimes.close('arena')
  const seat=onlineSeat(stage,lobby,{side,spot:side,late:!!lobby.status?.score?.some(Boolean),sums:({hits,froze,thawed})=>({hits,froze,thawed})})
  const {mine,team}=seat,d=toward(team),panel=modePanel(stage.touch,['throw']),show=fightShow(stage.scene,()=>stage.audio?.(),panel.say,mine)
  if(stage.touch)panel.labels(tr('Кидай'))
  let left=roundSeconds,hits=0,again=0
  return {
    captures:true,panel:panel.panel,
    again(){lobby.ask('join')},
    card:result=>({eyebrow:tr('Славутич-Арена · сніговий бій'),leave:tr('Піти з арени'),
      title:!result?tr('Бій триває'):seat.taken?tr('Ваше місце зайняли'):(seat.ours>seat.theirs?tr('Перемога!'):seat.ours<seat.theirs?tr('Поразка'):tr('Нічия'))+' '+seat.ours+'–'+seat.theirs,
      ...result&&{vote:good=>{lobby.tell('vote',good?'good':'bad')}}}),
    frame(raw,input){
      const dt=Math.min(.1,raw),now=performance.now(),m=lobby.mirror
      if(seat.frame(dt,now)){
        const t=seat.tally??{hits:0,froze:0,thawed:0}
        return {met:[seat.ours>=seat.theirs,false,false],rows:[[tr('Ваші влучання'),String(t.hits)],[tr('Заморозили'),String(t.froze)],[tr('Врятували своїх'),String(t.thawed)]]}
      }
      if(!m)return
      const {right,up,key,button}=steering(input.x,input.y,input.keys),down=key('Space','KeyE')||button(0)||button(1)||button(2)||panel.held.throw
      // A held button throws again as soon as the hand is ready.
      again=down?again-dt:0
      const c={u:-right*d,v:up*d,throw:down&&again<=0}
      if(c.throw)again=reload+.02
      if(Math.hypot(right,up)<.1&&!down)seat.idle+=dt
      if(!m.over)for(const row of m.steer(c,dt,now))lobby.steer(row)
      const s=m.sight(now,dt)
      if(!s)return
      seat.score=s.score;seat.tally=m.tally;left=roundSeconds-s.clock;hits=s.men[mine].hits
      show.draw(s,dt);show.hear(m.happenings(),s,s.men[mine]);show.roar(m.cheers());panel.frame(dt)
      show.view.names(s.men,(lobby.status?.people??[]).filter(([i])=>i!==mine),name=>lobby.name(name))
    },
    hud:()=>({left,line:teams[0]()+' '+seat.score.join('–')+' '+teams[1](),
      meters:[{label:tr('До льоду'),value:1-hits/frozenAt,low:hits===frozenAt-1},{label:tr('Влучань'),text:String(seat.tally?.hits??0)}]}),
    look:(camera,dt)=>show.look(camera,dt,stage.calm),
    probe:()=>lobby,
    dispose(){
      seat.dispose()
      show.dispose();panel.dispose()
      pastimes.close()
    }
  }
}
export const onlineGame=(lobby:Lobby<Mirror>,pastimes:Pastimes):{job:Job,game:Game}=>({job,game:{
  goals:()=>['','',''],
  create:stage=>create(stage,lobby,pastimes),
  help:touch=>touch?tr('Джойстик — рух, «Кидай» — сніжка в того, хто перед вами. Три влучання — лід. Станьте біля свого, щоб він відтанув.')
    :tr('WASD рухає, пробіл кидає в того, хто перед вами. Три влучання — лід. Станьте біля свого, щоб він відтанув.')
}})
