import type {Job} from '../games/index.ts'
import type {Game,Run,Stage} from '../games/types.ts'
import {tr} from '../i18n.ts'
import type {Lobby} from '../modes/lobby.ts'
import {modePanel,steering} from '../modes/panel.ts'
import {onlineSeat} from '../modes/seat.ts'
import type {Pastimes} from '../pastimes/index.ts'
import type {Mirror} from './mirror.ts'
import {hopper,loadTime,lowMuzzle,muzzle,pitchTo,quiet,roundSeconds,side,toward,type Input} from './rules.ts'
import {sights} from './sights.ts'
import {nearest,paintballShow,teams} from './show.ts'
import {mostPitch} from './wire.ts'

// Paintball for somebody in it. The mouse or a thumb turns the view, the ball goes
// where the cross in the middle points, and the stick moves as the eye looks.

const job:Job={id:'paintball-online',kind:'match',level:0,title:tr('Пейнтбол')}
const turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

function create(stage:Stage,lobby:Lobby<Mirror>,pastimes:Pastimes):Run{
  pastimes.close('arena')
  const seat=onlineSeat(stage,lobby,{side,spot:side,late:!!lobby.status?.score?.some(Boolean),sums:({outs,flags,shots})=>({hits:outs,flags,shots})})
  const {mine,team}=seat,panel=modePanel(stage.touch,['fire','crouch','load']),cross=sights(panel.panel,stage.calm)
  const show=paintballShow(stage.scene,()=>stage.audio?.(),{say:panel.say,...cross},mine)
  if(stage.touch)panel.labels(tr('Вогонь'),tr('Вниз'),tr('Фарба'))
  let left=roundSeconds,yaw=toward(team)>0?0:Math.PI,pitch=0,round=0,alive=[side,side],low=false,was=false
  let aim={yaw,pitch},seen:ReturnType<Mirror['sight']>,watched=mine,gun={paint:hopper,pods:2,loading:0}
  // The mouse button fires once the page has the mouse; the click that takes it does not.
  let pressed=false
  const down=(e:MouseEvent)=>{if(e.button===0&&document.pointerLockElement)pressed=true},up=(e:MouseEvent)=>{if(e.button===0)pressed=false},free=()=>{if(!document.pointerLockElement)pressed=false}
  document.addEventListener('mousedown',down);document.addEventListener('mouseup',up);document.addEventListener('pointerlockchange',free)
  // In the city C opens the settings and R turns the radio. Here they duck and load.
  const own=new Set<string>()
  const press=(e:KeyboardEvent)=>{
    if(e.code!=='KeyC'&&e.code!=='KeyR'||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||(e.target as Element|null)?.closest?.('input,textarea,select,[contenteditable=true]'))return
    e.preventDefault();own.add(e.code)
  },lift=(e:KeyboardEvent)=>{own.delete(e.code)},drop=()=>{own.clear()}
  addEventListener('keydown',press,true);addEventListener('keyup',lift,true);addEventListener('blur',drop)
  return {
    captures:true,panel:panel.panel,
    again(){lobby.ask('join')},
    card:result=>({eyebrow:tr('Славутич-Арена · пейнтбол'),leave:tr('Піти з арени'),
      title:!result?tr('Гра триває'):seat.taken?tr('Ваше місце зайняли'):(seat.ours>seat.theirs?tr('Перемога!'):seat.ours<seat.theirs?tr('Поразка'):tr('Нічия'))+' '+seat.ours+'–'+seat.theirs,
      ...result&&{vote:good=>{lobby.tell('vote',good?'good':'bad')}}}),
    frame(raw,input){
      const dt=Math.min(.1,raw),now=performance.now(),m=lobby.mirror
      if(seat.frame(dt,now)){
        const t=seat.tally??{outs:0,flags:0,shots:0}
        return {met:[seat.ours>=seat.theirs,false,false],rows:[[tr('Вибили суперників'),String(t.outs)],[tr('Принесли прапорів'),String(t.flags)],[tr('Влучність'),t.shots?Math.round(t.outs/t.shots*100)+' %':'–']]}
      }
      if(!m)return
      const {right,up:ahead,key,button}=steering(input.x,input.y,input.keys),held=panel.held
      const fire=pressed||key('Space')||button(7)||button(0)||held.fire
      // A thumb can't hold a third button, so on a phone it is pressed once to go down and once to get up.
      if(held.crouch&&!was)low=!low
      was=held.crouch
      const crouch=low||own.has('KeyC')||key('ShiftLeft','ShiftRight')||button(1)||button(6)
      yaw=turned(yaw-(input.look?.[0]??0));pitch=Math.max(-.6,Math.min(.6,pitch+(input.look?.[1]??0)))
      const me=seen?.men[mine]
      if(stage.touch&&fire&&seen&&me&&!me.out){
        // The view leans towards whoever is nearly in the cross, while the button is held.
        const t=nearest(seen,me,yaw,me.crouch?lowMuzzle:muzzle),k=1-Math.exp(-dt*7)
        if(t){yaw=turned(yaw+t.turn*k);pitch+=(pitchTo(t.far,t.rise)-.03-pitch)*k*.6}
      }
      const c:Input={u:Math.sin(yaw)*ahead-Math.cos(yaw)*right,v:Math.cos(yaw)*ahead+Math.sin(yaw)*right,fire,crouch,load:own.has('KeyR')||button(2)||held.load,...aim}
      const size=Math.hypot(c.u,c.v)
      if(size>1){c.u/=size;c.v/=size}
      if(size<.1&&!fire&&!input.look?.[0]&&!me?.out)seat.idle+=dt
      if(!m.over)for(const row of m.steer(me?.out?{...quiet,yaw,pitch}:c,dt,now))lobby.steer(row)
      const s=m.sight(now,dt)
      if(!s)return
      seen=s
      if(s.round!==round){round=s.round;yaw=toward(team)>0?0:Math.PI;pitch=0;low=false;watched=mine}
      // Out of the round: over the shoulder of a team mate who still plays.
      if(!s.men[mine].out)watched=mine
      else if(s.men[watched].out&&(watched!==mine||s.men.some(o=>o.team===team&&!o.out))){const i=s.men.findIndex(o=>o.team===team&&!o.out);if(i>=0)watched=i}
      seat.score=s.score;seat.tally=m.tally;left=roundSeconds-s.clock;gun={paint:m.gun.paint,pods:m.gun.pods,loading:m.gun.loading}
      alive=[0,1].map(t=>s.men.filter(o=>o.team===t&&!o.out).length)
      show.hear(m.happenings(),s,s.men[mine]);show.draw(s,dt);show.roar(m.cheers());panel.frame(dt);cross.frame(dt)
      show.view.names(s.men,(lobby.status?.people??[]).filter(([i])=>i!==mine),name=>lobby.name(name))
    },
    hud:()=>({left,line:teams[0]()+' '+seat.score.join('–')+' '+teams[1](),
      meters:[{label:tr('На полі'),text:alive[team]+' : '+alive[1-team],low:alive[team]===1},
        gun.loading>0?{label:tr('Засипаю'),value:1-gun.loading/loadTime}:{label:tr('Фарба'),value:gun.paint/hopper,text:gun.paint+' · '+gun.pods,low:gun.paint<7}]}),
    look(camera,dt){
      const s=seen
      if(!s)return
      const m=s.men[watched],own=watched===mine
      // A team mate is watched along their own aim, not along where I looked when I was hit.
      if(!own){const k=1-Math.exp(-dt*5);yaw=turned(yaw+turned(m.yaw-yaw)*k);pitch+=(-.03-pitch)*k}
      const at=show.look(camera,m,yaw,pitch,dt,s),h=m.crouch?lowMuzzle:muzzle
      const du=at.u-m.u,dv=at.v-m.v,flat=Math.hypot(du,dv)
      // From the barrel to where the cross points, with the fall of the ball. Too near there is nothing to meet.
      aim=flat>1.6?{yaw:Math.atan2(du,dv),pitch:Math.max(-mostPitch,Math.min(mostPitch,pitchTo(flat,at.h-h)))}:{yaw,pitch}
      cross.show(own&&!m.out&&s.phase!=='full',at.man>=0)
    },
    probe:()=>lobby,
    dispose(){
      removeEventListener('keydown',press,true);removeEventListener('keyup',lift,true);removeEventListener('blur',drop)
      document.removeEventListener('mousedown',down);document.removeEventListener('mouseup',up);document.removeEventListener('pointerlockchange',free)
      seat.dispose()
      show.dispose();cross.dispose();panel.dispose()
      pastimes.close()
    }
  }
}
export const onlineGame=(lobby:Lobby<Mirror>,pastimes:Pastimes):{job:Job,game:Game}=>({job,game:{
  goals:()=>['','',''],
  create:stage=>create(stage,lobby,pastimes),
  help:touch=>touch?tr('Джойстик — рух, палець по екрану — приціл. Одна кулька — і ви поза грою до наступного раунду. Виб’йте всіх або донесіть прапор з центру на базу суперника.')
    :tr('WASD — рух, миша — приціл, ліва кнопка або пробіл — вогонь, C — присісти, R — засипати фарбу. Одна кулька — і ви поза грою до наступного раунду. Виб’йте всіх або донесіть прапор з центру на базу суперника.')
}})
