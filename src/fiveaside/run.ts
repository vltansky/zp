import type {PerspectiveCamera} from 'three'
import {arenaLevel,arenaPoint,arenaTilt} from '../arenaPlan.ts'
import type {Job} from '../games/index.ts'
import type {Game,Run,Stage} from '../games/types.ts'
import {tr} from '../i18n.ts'
import {boardNames,shirtNumbers,type Figure,type MatchState} from '../matchday/match.ts'
import type {Pastimes} from '../pastimes/index.ts'
import {knock} from '../pastimes/thud.ts'
import {bot} from './bots.ts'
import {fiveControls} from './controls.ts'
import {crowdSound} from './crowdSound.ts'
import {live} from './live.ts'
import {Match,radius,side,step,toward,type Input} from './rules.ts'
import {boardLine,fiveScene} from './scene.ts'

// Five-a-side on the arena for one person, bots in the other nine places.
// The rules know nothing of this file; docs/five-a-side.md.

const job:Job={id:'five-a-side',kind:'match',level:0,title:tr('5 на 5')}
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
const mix=(a:number,b:number,k:number)=>a+(b-a)*k
/** Keeper, back, left, right, forward: numbers from the sheet of the Super Cup. */
const numbers=[30,5,7,10,9].map(n=>Math.max(0,shirtNumbers.indexOf(n)))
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
  let match:Match,before:Float32Array,spare=0,cheer=0,lowest=1,finish=0
  const figures:Figure[]=Array.from({length:side*2},(_,i)=>({u:0,v:0,visible:true,number:numbers[i%side],kit:(i<side?0:2)+(i%side?0:1),poseAt:0,roll:0,lean:0,face:[0,1]}))
  const eye={u:0,v:0,h:8,lu:0,lv:0,fresh:true}
  const mood={home:0,away:0,roarHome:0,roarAway:0,north:.3,south:.2}
  const shown:MatchState={phase:'first',minute:0,half:0,clock:'',score:[0,0],ball:[0,radius,0],ballSize:1.35,figures,mood}
  const pending:Input={u:0,v:0,sprint:false,pass:false,tackle:false,shoot:0}
  const where=()=>{match.men.forEach((m,i)=>{before[i*2]=m.u;before[i*2+1]=m.v});before.set([match.ball.u,match.ball.v,match.ball.h],side*4)}
  function restart(){
    match=new Match({seed:Math.random()*2**31|0,bots:bot})
    match.seat(mine,true)
    before=new Float32Array(side*4+3)
    where();spare=0;cheer=0;finish=0;eye.fresh=true
    pending.pass=pending.tackle=false;pending.shoot=0
    controls.release();draw(0,1)
  }
  function draw(dt:number,k:number){
    match.men.forEach((m,i)=>{
      const f=figures[i]
      f.u=mix(before[i*2],m.u,k);f.v=mix(before[i*2+1],m.v,k)
      f.face=[m.fu,m.fv]
      f.pose=undefined;f.roll=0;f.lean=0;f.poseAt=0
      const kick=match.time-m.kicked
      if(m.state==='dive'){
        f.pose='dive';f.face=[0,toward(m.team)]
        f.roll=Math.sign(m.vu||1)*clamp((.75-m.left)/.2,0,1)*clamp(m.left/.2,0,1)
      }else if(m.state==='tackle'){f.pose='kick';f.poseAt=.6;f.lean=.95*clamp((.36-m.left)/.1,0,1)}
      else if(m.state==='down')f.lean=-.45*clamp(m.left/.25,0,1)
      else if(kick<.34){f.pose='kick';f.poseAt=.35+kick/.34*.64}
      else if(match.phase==='goal'&&m.team===match.lastGoal!.team&&m.place)f.pose='celebrate'
    })
    const b=match.ball
    shown.ball=[mix(before[side*4],b.u,k),mix(before[side*4+2],b.h,k),mix(before[side*4+1],b.v,k)]
    shown.score=match.score
    shown.minute=match.clock/60
    shown.clock=match.phase==='full'?tr('КІНЕЦЬ'):Math.floor(shown.minute)+1+'\''
    // The stands lean on a chance and explode on a goal.
    const near=clamp((Math.abs(b.v)-10)/9,0,1)*.45,home=match.owner!==undefined?match.men[match.owner].team===0:match.last===0
    mood.home=(home?near:-.1)+(match.lastGoal?.team===0?cheer*1.6:-cheer*.8)
    mood.away=(home?-.1:near)+(match.lastGoal?.team===1?cheer*1.6:-cheer*.8)
    mood.roarHome=match.lastGoal?.team===0?cheer*.14:0;mood.roarAway=match.lastGoal?.team===1?cheer*.14:0
    mood.north=.3+(mood.roarHome?cheer*.7:0);mood.south=.2+(mood.roarAway?cheer*.8:0)
    cheer=Math.max(0,cheer-dt/7)
    crowd.swell(Math.min(1,near+cheer),dt===0)
    const me=match.men[mine],owner=match.owner===undefined?undefined:match.men[match.owner]
    view.marks({u:figures[mine].u,v:figures[mine].v,fu:me.fu,fv:me.fv},
      owner&&owner!==me&&owner.team===team?figures[match.owner!]:undefined,{u:shown.ball[0],h:shown.ball[1],v:shown.ball[2]})
  }
  function hear(){
    const audio=stage.audio?.(),me=match.men[mine]
    for(const h of match.happenings.splice(0)){
      const far=Math.hypot(match.ball.u-me.u,match.ball.v-me.v)
      if(h.kind==='pass')knock('kick',audio,far,.3+h.power*.4)
      else if(h.kind==='shot'){knock('kick',audio,far,.6+h.power*.5);cheer=Math.max(cheer,.12)}
      else if(h.kind==='post'){knock('metal',audio,far,1);cheer=Math.max(cheer,.4)}
      else if(h.kind==='board')knock('wood',audio,far,h.power*.7)
      else if(h.kind==='save'){knock('bounce',audio,far,1);cheer=Math.max(cheer,.35);if(h.team===team)controls.say(tr('Врятував!'),tr('Воротар на місці'),1.3)}
      else if(h.kind==='tackle'){knock('rug',audio,far,.35);if(h.man===mine)controls.say(tr('Відбір!'),tr('М’яч ваш'),.9)}
      else if(h.kind==='kickoff')crowd.whistle(1)
      else if(h.kind==='whistle')crowd.whistle(3)
      else if(h.kind==='goal'){
        knock('net',audio,0,1);cheer=1
        const g=match.lastGoal!,score=match.score.join('–'),helped=!g.own&&me.tally.assists>assists
        controls.say(g.team===team?tr('ГОЛ!'):tr('Пропустили'),
          (g.own?tr('Автогол'):g.man===mine?tr('Забили ви!'):helped?tr('Ваша передача!'):tr(boardNames[g.team]))+' · '+score,3.4)
        assists=me.tally.assists
      }
    }
  }
  let assists=0
  restart()
  live.board={homeName:boardNames[0],awayName:boardNames[1],subtitle:boardLine}
  live.state=()=>shown
  return {
    captures:true,restart(){assists=0;restart()},panel:controls.panel,
    card:result=>{
      const [a,b]=match.score
      return {eyebrow:tr('Славутич-Арена · 5 на 5'),leave:tr('Піти з поля'),
        title:!result?tr('Пауза'):(a>b?tr('Перемога!'):a<b?tr('Поразка'):tr('Нічия'))+' '+a+'–'+b}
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
      hear();draw(dt,spare/step);controls.frame(dt)
      lowest=Math.min(1,me.stamina)
      live.board!.clock=shown.clock
      if(match.phase!=='full'||(finish+=dt)<2.2)return
      const t=me.tally,[a,b]=match.score
      return {met:[a>=b,t.goals+t.assists>0,t.tackles>=3],rows:[[tr('Ваші голи'),String(t.goals)],[tr('Гольові передачі'),String(t.assists)],
        [tr('Точні паси'),String(t.passes)],[tr('Відбори'),String(t.tackles)]]}
    },
    hud(){
      const me=match.men[mine]
      return {left:match.length-match.clock,line:tr(boardNames[0])+' '+match.score.join('–')+' '+tr(boardNames[1]),
        meters:[{label:tr('Сили'),value:lowest,low:lowest<.25},{label:tr('Голи'),text:String(me.tally.goals)},{label:tr('Паси'),text:String(me.tally.passes)}]}
    },
    look(camera:PerspectiveCamera,dt){
      const me=figures[mine],[bu,,bv]=shown.ball,d=toward(team),tall=camera.aspect<1
      const goal=match.phase==='goal'&&!match.lastGoal!.own?figures[match.lastGoal!.man]:undefined
      // From behind the own goal, so that up is always forward, and far enough back
      // to keep both me and the ball in the picture, whichever is nearer.
      const a=me.v*d,b=bv*d,rear=Math.max(Math.min(a,b),a-15),spread=Math.min(20,Math.max(a,b)-rear)
      const back=tall?11:8.6,height=(tall?8:5.2)+spread*.24
      const want=goal?{u:goal.u,v:goal.v-d*6.5,h:3,lu:goal.u,lv:goal.v}
        :{u:mix(me.u,bu,.4)*.86,v:(rear-back)*d,h:height,lu:mix(me.u,bu,.4),lv:(rear+(tall?4:3.2)+spread*.45)*d}
      const k=eye.fresh?1:1-Math.exp(-dt*(goal?2.6:stage.calm?4:5.5))
      eye.fresh=false
      eye.u=mix(eye.u,want.u,k);eye.v=mix(eye.v,want.v,k);eye.h=mix(eye.h,want.h,k);eye.lu=mix(eye.lu,want.lu,k);eye.lv=mix(eye.lv,want.lv,k)
      const [x,z]=arenaPoint(eye.u,eye.v),[tx,tz]=arenaPoint(eye.lu,eye.lv)
      camera.position.set(x,arenaLevel+eye.h,z)
      const fov=tall?66:52
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
      camera.lookAt(tx,arenaLevel+.9,tz)
      camera.updateMatrixWorld()
    },
    probe:()=>match,
    dispose(){
      live.state=live.board=undefined
      view.dispose();controls.dispose();crowd.dispose()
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
