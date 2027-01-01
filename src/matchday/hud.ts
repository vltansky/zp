import {tr} from '../i18n.ts'
import {boardNames,secondsPerMinute,teamNames,type MatchState} from './match.ts'

// A quiet line under the top of the screen while the Super Cup is on, and a
// short notice for every goal. Text changes only when the score or the
// shown minute does: no layout work in the other frames.

const style=`
#matchdayHud{position:absolute;left:50%;top:calc(var(--top) + 48px);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;
  max-width:calc(100vw - 24px);pointer-events:none;z-index:4}
#matchdayHud[hidden]{display:none}
#matchdayHud .line{background:var(--panel);border-radius:9px;padding:5px 11px;font-size:.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  max-width:100%;font-variant-numeric:tabular-nums}
#matchdayHud .line b{color:var(--accent);font-weight:650}
#matchdayHud .goal{background:var(--panel);border-radius:9px;padding:7px 13px;font-size:.92rem;font-weight:650;color:var(--accent);text-align:center;
  animation:matchdayGoal .35s ease-out both}
#matchdayHud .goal[hidden]{display:none}
@keyframes matchdayGoal{from{opacity:0;transform:translateY(-6px)}}
@media(max-width:790px){#matchdayHud{top:calc(var(--top) + env(safe-area-inset-top,0px) + 104px)}#matchdayHud .line{font-size:.72rem;padding:4px 9px}
  #matchdayHud .line{white-space:normal;text-align:center}#matchdayHud .cup{display:block}#matchdayHud .goal{font-size:.82rem;max-width:86vw}}
.touchUi #ui #found{top:max(calc(var(--top) + 142px),var(--matchday-below,0px))}
.photograph #matchdayHud{display:none}
`

export function matchHud(){
  const sheet=document.createElement('style')
  sheet.textContent=style
  document.head.append(sheet)
  const box=document.createElement('div'),line=document.createElement('div'),cup=document.createElement('span'),text=document.createElement('span'),goal=document.createElement('div')
  box.id='matchdayHud';box.hidden=true
  line.className='line';cup.className='cup';goal.className='goal';goal.hidden=true;goal.setAttribute('role','status')
  cup.textContent=tr('Суперкубок України 2010')+' · '
  line.append(cup,text)
  box.append(line,goal)
  ;(document.getElementById('ui')??document.body).append(box)
  let shown='',told:MatchState['lastGoal'],until=0,on=false
  // On phones the city's cards sit at the top: put them below the score and goal notice.
  function stack(){
    if(box.hidden)document.documentElement.style.removeProperty('--matchday-below');
    else document.documentElement.style.setProperty('--matchday-below',(box.offsetTop+box.offsetHeight+6)+'px');
  }
  new ResizeObserver(stack).observe(box)
  window.addEventListener('resize',stack)
  return {
    update(s:MatchState,visible:boolean,now:number){
      if(visible!==on){on=visible;box.hidden=!visible;stack()}
      const clock=s.phase==='fulltime'?s.clock+' · '+tr('КІНЕЦЬ'):tr(s.clock)
      const next=`${tr(boardNames[0])} <b>${s.score[0]}–${s.score[1]}</b> ${tr(boardNames[1])} · ${clock}`
      if(next!==shown){shown=next;text.innerHTML=next}
      const g=s.lastGoal
      if(g!==told){
        told=g
        // Only a goal that has just gone in, not one passed over by a jump of the clock.
        const ago=g&&(s.phase==='first'||s.phase==='second')?(s.minute-g.minute)*secondsPerMinute:Infinity
        if(g&&ago<10){
          goal.textContent=`${tr('ГОЛ!')} ${g.minute}' ${tr(g.name)} (${tr(teamNames[g.team])}) · ${g.score[0]}–${g.score[1]}`
          goal.hidden=false;until=now+5
        }else goal.hidden=true
      }
      if(!goal.hidden&&now>until)goal.hidden=true
    },
  }
}
