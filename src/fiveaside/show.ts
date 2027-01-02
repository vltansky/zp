import type {PerspectiveCamera} from 'three'
import {arenaLevel,arenaPoint} from '../arenaPlan.ts'
import {tr} from '../i18n.ts'
import {boardNames,shirtNumbers,type Figure,type MatchState} from '../matchday/match.ts'
import {knock} from '../pastimes/thud.ts'
import type {crowdSound} from '../modes/crowdSound.ts'
import type {fiveControls} from './controls.ts'
import {live} from '../matchday/live.ts'
import {radius,side,toward,type Happening,type Phase,type State,type Tally} from './rules.ts'
import {boardLine,type fiveScene} from './scene.ts'

// The picture and the sound of a match, whoever runs it: the page itself
// (run.ts), or the relay for a player (onlineRun.ts) or a spectator (watch.ts).

/** One moment of a match as the eye sees it. */
export interface Sight{
  men:readonly {u:number,v:number,vu:number,fu:number,fv:number,team:0|1,place:number,state:State,
    /** Seconds since his last kick, and whether it was a pass. */
    kick:number,passed:boolean}[]
  ball:{u:number,v:number,h:number}
  owner?:number,last:0|1,phase:Phase,clock:number,score:[number,number]
  lastGoal?:{man:number,team:0|1,own:boolean}
}
/** Keeper, back, left, right, forward: numbers from the sheet of the Super Cup. */
const numbers=[30,5,7,10,9].map(n=>Math.max(0,shirtNumbers.indexOf(n)))
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
const mix=(a:number,b:number,k:number)=>a+(b-a)*k

/** `mine` is the place of the person at this screen; a spectator has none. */
export function matchShow(view:ReturnType<typeof fiveScene>,crowd:ReturnType<typeof crowdSound>,mine?:number){
  const team=mine===undefined||mine<side?0:1
  const figures:Figure[]=Array.from({length:side*2},(_,i)=>({u:0,v:0,visible:true,number:numbers[i%side],kit:(i<side?0:2)+(i%side?0:1),poseAt:0,roll:0,face:[0,1]}))
  const eye={u:0,v:0,h:8,lu:0,lv:0,fresh:true}
  const mood={home:0,away:0,roarHome:0,roarAway:0,north:.3,south:.2}
  const shown:MatchState={phase:'first',minute:0,half:0,clock:'',score:[0,0],ball:[0,radius,0],ballSize:1.35,figures,mood}
  let cheer=0,goal:Sight['lastGoal'],assists=0
  live.board={homeName:boardNames[0],awayName:boardNames[1],subtitle:boardLine}
  live.state=()=>shown
  return {
    shown,figures,
    fresh(){cheer=0;assists=0;goal=undefined;eye.fresh=true},
    draw(s:Sight,dt:number){
      s.men.forEach((m,i)=>{
        const f=figures[i]
        f.u=m.u;f.v=m.v;f.face=[m.fu,m.fv]
        const was=f.pose
        f.pose=undefined;f.roll=0;f.poseAt=0
        if(m.state==='dive'){f.pose='dive';f.face=[0,toward(m.team)];f.roll=Math.sign(m.vu||1)}
        else if(m.state==='tackle')f.pose='slide'
        // A tackle that missed ends where the slide does; a man who lost the ball stumbles.
        else if(m.state==='down')f.pose=was==='slide'?'slide':'trip'
        else if(m.kick<.36){f.pose=m.passed?'pass':'kick';f.poseAt=.5+m.kick/.36*.5}
        else if(s.phase==='goal'&&m.team===s.lastGoal?.team&&m.place)f.pose='celebrate'
      })
      goal=s.phase==='goal'?s.lastGoal:undefined
      shown.ball=[s.ball.u,s.ball.h,s.ball.v]
      shown.score=s.score
      shown.minute=s.clock/60
      shown.clock=s.phase==='full'?tr('КІНЕЦЬ'):Math.floor(shown.minute)+1+'\''
      live.board!.clock=shown.clock
      // The stands lean on a chance and explode on a goal.
      const near=clamp((Math.abs(s.ball.v)-10)/9,0,1)*.45,home=s.owner!==undefined?s.men[s.owner].team===0:s.last===0
      const scorer=s.lastGoal?.team
      mood.home=(home?near:-.1)+(scorer===0?cheer*1.6:-cheer*.8)
      mood.away=(home?-.1:near)+(scorer===1?cheer*1.6:-cheer*.8)
      mood.roarHome=scorer===0?cheer*.14:0;mood.roarAway=scorer===1?cheer*.14:0
      mood.north=.3+(mood.roarHome?cheer*.7:0);mood.south=.2+(mood.roarAway?cheer*.8:0)
      cheer=Math.max(0,cheer-dt/7)
      crowd.swell(Math.min(1,near+cheer),dt===0)
      const me=mine===undefined?undefined:s.men[mine],owner=s.owner===undefined?undefined:s.men[s.owner]
      view.marks(me,owner&&owner!==me&&owner.team===team?figures[s.owner!]:undefined,s.ball)
    },
    /** People in the stands join in. */
    roar(n:number){if(n)cheer=Math.min(1,Math.max(cheer,.25)+n*.12)},
    /** `at` is where the listener stands on the pitch. */
    hear(list:readonly Happening[],s:Sight,at:{u:number,v:number},audio?:AudioContext,mineTally?:Tally,controls?:ReturnType<typeof fiveControls>){
      for(const h of list){
        const far=Math.hypot(s.ball.u-at.u,s.ball.v-at.v)
        if(h.kind==='pass')knock('kick',audio,far,.3+h.power*.4)
        else if(h.kind==='shot'){knock('kick',audio,far,.6+h.power*.5);cheer=Math.max(cheer,.12)}
        else if(h.kind==='post'){knock('metal',audio,far,1);cheer=Math.max(cheer,.4)}
        else if(h.kind==='board')knock('wood',audio,far,h.power*.7)
        else if(h.kind==='save'){knock('bounce',audio,far,1);cheer=Math.max(cheer,.35);if(h.team===team)controls?.say(tr('Врятував!'),tr('Воротар на місці'),1.3)}
        else if(h.kind==='tackle'){knock('rug',audio,far,.35);if(h.man===mine)controls?.say(tr('Відбір!'),tr('М’яч ваш'),.9)}
        else if(h.kind==='kickoff')crowd.whistle(1)
        else if(h.kind==='whistle')crowd.whistle(3)
        else if(h.kind==='goal'){
          knock('net',audio,0,1);cheer=1
          const g=s.lastGoal,score=s.score.join('–'),helped=!!mineTally&&!g?.own&&mineTally.assists>assists
          controls?.say(h.team===team?tr('ГОЛ!'):tr('Пропустили'),
            (g?.own?tr('Автогол'):h.man===mine?tr('Забили ви!'):helped?tr('Ваша передача!'):tr(boardNames[h.team??0]))+' · '+score,3.4)
          assists=mineTally?.assists??0
        }
      }
    },
    look(camera:PerspectiveCamera,dt:number,calm:boolean){
      const me=figures[mine??4],[bu,,bv]=shown.ball,d=toward(team),tall=camera.aspect<1
      const hero=goal&&!goal.own?figures[goal.man]:undefined
      // From behind the own goal, so that up is always forward, and far enough back
      // to keep both me and the ball in the picture, whichever is nearer.
      const a=me.v*d,b=bv*d,rear=Math.max(Math.min(a,b),a-15),spread=Math.min(20,Math.max(a,b)-rear)
      const back=tall?11:8.6,height=(tall?8:5.2)+spread*.24
      const want=hero?{u:hero.u,v:hero.v-d*6.5,h:3,lu:hero.u,lv:hero.v}
        :{u:mix(me.u,bu,.4)*.86,v:(rear-back)*d,h:height,lu:mix(me.u,bu,.4),lv:(rear+(tall?4:3.2)+spread*.45)*d}
      const k=eye.fresh?1:1-Math.exp(-dt*(hero?2.6:calm?4:5.5))
      eye.fresh=false
      eye.u=mix(eye.u,want.u,k);eye.v=mix(eye.v,want.v,k);eye.h=mix(eye.h,want.h,k);eye.lu=mix(eye.lu,want.lu,k);eye.lv=mix(eye.lv,want.lv,k)
      const [x,z]=arenaPoint(eye.u,eye.v),[tx,tz]=arenaPoint(eye.lu,eye.lv)
      camera.position.set(x,arenaLevel+eye.h,z)
      const fov=tall?66:52
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
      camera.lookAt(tx,arenaLevel+.9,tz)
      camera.updateMatrixWorld()
    },
    dispose(){live.state=live.board=undefined;view.dispose();crowd.dispose()}
  }
}
/** The rows of the result page. */
export const tallyRows=(t:Tally):[string,string][]=>[[tr('Ваші голи'),String(t.goals)],[tr('Гольові передачі'),String(t.assists)],
  [tr('Точні паси'),String(t.passes)],[tr('Відбори'),String(t.tackles)]]
export const verdict=(ours:number,theirs:number)=>ours>theirs?tr('Перемога!'):ours<theirs?tr('Поразка'):tr('Нічия')
