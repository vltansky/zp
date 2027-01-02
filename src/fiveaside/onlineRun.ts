import type {Job} from '../games/index.ts'
import type {Game,Run,Stage} from '../games/types.ts'
import {tr} from '../i18n.ts'
import {boardNames} from '../matchday/match.ts'
import type {Pastimes} from '../pastimes/index.ts'
import type {Lobby} from '../modes/lobby.ts'
import {onlineSeat} from '../modes/seat.ts'
import {fiveControls} from './controls.ts'
import {crowdSound} from '../modes/crowdSound.ts'
import type {Mirror} from './mirror.ts'
import {side} from './rules.ts'
import {fiveScene} from './scene.ts'
import {matchShow,tallyRows,verdict} from './show.ts'
import {matchLength} from './wire.ts'

// Five-a-side with other people. The relay plays the match; this frame sends the
// stick and the buttons and shows what comes back.

const job:Job={id:'five-online',kind:'match',level:0,title:tr('5 на 5')}

function create(stage:Stage,lobby:Lobby<Mirror>,pastimes:Pastimes):Run{
  const {touch}=stage,now=lobby.status
  pastimes.close('arena')
  const seat=onlineSeat(stage,lobby,{side,spot:4,late:!!now?.score?.some(Boolean)||(now?.left??matchLength)<matchLength-5,
    sums:({goals,assists,passes,tackles})=>({goals,assists,passes,tackles})})
  const {mine,team}=seat,view=fiveScene(),controls=fiveControls(touch),show=matchShow(view,crowdSound(()=>stage.audio?.()),mine)
  stage.scene.add(view.group)
  let left=matchLength
  const tally=()=>seat.tally??{goals:0,assists:0,tackles:0,saves:0,passes:0}
  return {
    captures:true,panel:controls.panel,
    again(){lobby.ask('join')},
    card:result=>({eyebrow:tr('Славутич-Арена · 5 на 5'),leave:tr('Піти з поля'),
      title:!result?tr('Матч триває'):seat.taken?tr('Ваше місце зайняли'):verdict(seat.ours,seat.theirs)+' '+seat.ours+'–'+seat.theirs,
      ...result&&{vote:good=>{lobby.tell('vote',good?'good':'bad')}}}),
    frame(raw,input){
      const dt=Math.min(.1,raw),now=performance.now(),m=lobby.mirror
      if(seat.frame(dt,now))return {met:[seat.ours>=seat.theirs,seat.ours>seat.theirs,!seat.taken],rows:tallyRows(tally())}
      if(!m)return
      const owner=m.last?.o??-1
      const c=controls.read(dt,input.x,input.y,input.keys,team,owner===mine?'me':owner>=0&&(owner<side?0:1)===team?'mate':'other')
      if(Math.hypot(c.u,c.v)<.1&&!c.pass&&!c.tackle&&!c.shoot)seat.idle+=dt
      if(m.last?.p!==4)for(const row of m.steer(c,dt,now))lobby.steer(row)
      const s=m.sight(now,dt)
      if(!s)return
      seat.score=s.score;seat.tally=m.tally;left=matchLength-s.clock
      show.draw(s,dt);show.hear(m.happenings(),s,s.men[mine],stage.audio?.(),seat.tally,controls);show.roar(m.cheers());controls.frame(dt)
      view.names(s.men,(lobby.status?.people??[]).filter(([i])=>i!==mine),name=>lobby.name(name))
    },
    hud(){
      const k=lobby.mirror?.stamina??1
      return {left,line:tr(boardNames[0])+' '+seat.score.join('–')+' '+tr(boardNames[1]),
        meters:[{label:tr('Сили'),value:k,low:k<.25},{label:tr('Голи'),text:String(tally().goals)},{label:tr('Паси'),text:String(tally().passes)}]}
    },
    look:(camera,dt)=>show.look(camera,dt,stage.calm),
    probe:()=>lobby,
    dispose(){
      seat.dispose()
      show.dispose();controls.dispose()
      pastimes.close()
    }
  }
}
export const onlineGame=(lobby:Lobby<Mirror>,pastimes:Pastimes):{job:Job,game:Game}=>({job,game:{
  goals:()=>['','',''],
  create:stage=>create(stage,lobby,pastimes),
  help:touch=>touch?tr('Джойстик до краю — біг. «Пас» без м’яча просить передачу. «Удар» тримайте для сили, без м’яча це відбір.')
    :tr('WASD рухає, Shift біг. E — пас або «дай мені». Пробіл — удар, тримайте для сили; без м’яча це відбір.')
}})
