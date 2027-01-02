import type {PerspectiveCamera,Scene} from 'three'
import {arenaGrass,arenaPoint} from '../arenaPlan.ts'
import {tr} from '../i18n.ts'
import {arenaLocal} from '../matchday/guide.ts'
import {live} from '../matchday/live.ts'
import type {Figure,MatchState} from '../matchday/match.ts'
import {crowdSound} from '../modes/crowdSound.ts'
import type {Lobby} from '../modes/lobby.ts'
import type {Watch} from '../modes/page.ts'
import {step} from '../modes/wire.ts'
import type {Pastimes} from '../pastimes/index.ts'
import {knock} from '../pastimes/thud.ts'
import type {Mirror,Sight} from './mirror.ts'
import {ballOf,cover,flown,mostly,side,strikes,travel,type Ball,type Happening} from './rules.ts'
import {paintballScene,screen,screenClock} from './scene.ts'

// The picture and the sound of paintball, for somebody in it and for somebody who
// watches. The figures, the stands and the score screen are those of the stadium.

export const teams=[()=>tr('Малинові'),()=>tr('Бірюзові')] as const
const mix=(a:number,b:number,k:number)=>a+(b-a)*k
/** The eye over the right shoulder: behind, aside and up from the feet. */
const shoulder={back:2.35,aside:.62,up:1.78,low:1.28}

export interface News{
  say(title:string,text:string,seconds:number):void
  /** A ball of mine put somebody out. */
  mark():void
  /** I am out, in the paint of this side. */
  blot(team:0|1):void
}
/** `mine` is the place of the person at this screen; a spectator has none. */
export function paintballShow(scene:Scene,audio:()=>AudioContext|undefined,news?:News,mine?:number){
  const view=paintballScene(),crowd=crowdSound(audio),team=mine===undefined||mine<side?0:1
  scene.add(view.group)
  const figures:Figure[]=Array.from({length:side*2},(_,i)=>({u:0,v:0,visible:true,number:-1,kit:i<side?5:6,poseAt:0,roll:0,face:[0,1],hold:0}))
  const mood={home:0,away:0,roarHome:0,roarAway:0,north:.3,south:.2},eye={up:shoulder.up,back:shoulder.back,fresh:true}
  const shown:MatchState={phase:'first',minute:0,half:0,clock:'',score:[0,0],ball:[0,0,0],ballSize:0,figures,mood,
    gear:(i,hands,head)=>view.gear(i,hands,head,figures[i].hold===undefined)}
  let cheer=0,spare=0,round=0,air:Ball[]=[]
  live.board={...screen}
  live.state=()=>shown
  const teamOf=(i:number)=>i<side?0:1
  return {
    view,
    get air(){return air},
    draw(s:Sight,dt:number){
      if(s.round!==round){round=s.round;air=[];view.wash()}
      s.men.forEach((m,i)=>{
        const f=figures[i]
        f.u=m.u;f.v=m.v;f.face=[Math.sin(m.yaw),Math.cos(m.yaw)]
        f.crouch=m.crouch;f.hold=m.out?undefined:m.loads?-.5:m.pitch
        f.pose=m.out||s.phase==='round'&&s.won===m.team?'celebrate':undefined
        if(f.pose)f.hold=undefined
      })
      // Every page flies the same balls by the same rules, and stops them at whom it sees.
      for(spare=Math.min(spare+dt,.1);spare>=step;spare-=step)air=air.filter(b=>{
        const {u,v,h}=b,by=teamOf(b.by),mark=travel(b),du=b.u-u,dv=b.v-v,dh=b.h-h
        for(const m of s.men){
          const t=m.team===by||m.out?undefined:strikes(m,u,v,h,du,dv,dh)
          if(t===undefined)continue
          view.burst({u:u+du*t,v:v+dv*t,h:h+dh*t,nu:-du,nv:-dv,nh:.3},by,9)
          return false
        }
        if(!mark)return !flown(b)
        view.stain(mark,by);view.burst(mark,by,mark.nh?3:6)
        knock('splat',audio(),near(mark.u,mark.v),.8)
        return false
      })
      shown.score=s.score
      shown.clock=live.board!.clock=screenClock(s.round,s.phase==='full')
      mood.home=s.won===0?cheer:0;mood.away=s.won===1?cheer:0
      cheer=Math.max(0,cheer-dt/5)
      crowd.swell(Math.min(1,.15+cheer),dt===0)
      view.draw(s,air,dt)
    },
    roar(n:number){if(n)cheer=Math.min(1,cheer+n*.15)},
    /** `at` is where the listener stands on the field. */
    hear(list:readonly Happening[],s:Sight,at:{u:number,v:number}){
      ears.u=at.u;ears.v=at.v
      for(const h of list){
        if(h.kind==='shot'){air.push(ballOf(h));knock('pop',audio(),near(h.u,h.v),h.man===mine?1:.8)}
        else if(h.kind==='out'){
          const m=s.men[h.man],by=s.men[h.by],from=Math.atan2(by.u-m.u,by.v-m.v)
          knock('splat',audio(),near(m.u,m.v),1);cheer=Math.max(cheer,.4)
          view.smear(h.man,h.h+(m.crouch?.4:0),from-m.yaw)
          if(h.man===mine){news?.blot(by.team);news?.say(tr('Вас заляпали'),tr('Наступний раунд — зовсім скоро'),2.5)}
          else if(h.by===mine){news?.mark();news?.say(tr('Влучно!'),tr('Мінус один'),1)}
        }else if(h.kind==='flag'){
          cheer=Math.max(cheer,.5);knock('checkpoint',audio(),0,1)
          news?.say(h.man===mine?tr('Прапор у вас!'):teamOf(h.man)===team?tr('Прапор у ваших'):tr('Прапор у суперника'),
            h.man===mine?tr('Несіть його на базу суперника'):teamOf(h.man)===team?tr('Прикрийте'):tr('Зупиніть його'),2)
        }else if(h.kind==='drop')news?.say(tr('Прапор упав'),tr('Його може підняти кожен'),1.4)
        else if(h.kind==='start'){crowd.whistle(1);news?.say(tr('Гра!'),tr('Виб’йте всіх або донесіть прапор'),1.6)}
        else if(h.kind==='round'){
          cheer=1;crowd.whistle(2)
          news?.say(h.man===undefined?tr('Раунд без переможця'):h.man===team?tr('Раунд ваш!'):tr('Раунд за суперником'),s.score.join('–'),3)
        }else if(h.kind==='end')crowd.whistle(3)
      }
    },
    /** Over the shoulder of a man, looking along my own aim. Returns where the middle of the screen is on the field. */
    look(camera:PerspectiveCamera,m:Sight['men'][number],yaw:number,pitch:number,dt:number,s:Sight){
      const k=eye.fresh?1:1-Math.exp(-dt*12),fov=camera.aspect<1?74:60
      eye.up=mix(eye.up,m.crouch?shoulder.low:shoulder.up,k)
      const fu=Math.sin(yaw),fv=Math.cos(yaw),c=Math.cos(pitch),n=Math.sin(pitch)
      const au=-fv*shoulder.aside,av=fu*shoulder.aside,du=-fu*c*shoulder.back+au,dv=-fv*c*shoulder.back+av,dh=eye.up-1.5-n*shoulder.back*.8
      // Never inside a bunker: the eye comes closer instead.
      const wall=cover(m.u,m.v,1.5-(m.crouch?.4:0),du,dv,dh+(m.crouch?.4:0)),back=wall?Math.max(.12,wall.t-.12):1
      eye.back=back<eye.back||eye.fresh?back:mix(eye.back,back,1-Math.exp(-dt*5))
      eye.fresh=false
      const from={u:m.u+du*eye.back,v:m.v+dv*eye.back,h:Math.max(.25,mix(1.5-(m.crouch?.4:0),eye.up-n*shoulder.back*.8,eye.back))}
      const [x,z]=arenaPoint(from.u,from.v),[tx,tz]=arenaPoint(from.u+fu*c*10,from.v+fv*c*10)
      camera.position.set(x,arenaGrass+from.h,z)
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
      camera.lookAt(tx,arenaGrass+from.h+n*10,tz);camera.updateMatrixWorld()
      // What the cross points at: a bunker, somebody of the other side, or the air far away.
      const far=45,ru=fu*c*far,rv=fv*c*far,rh=n*far
      // What stands between the eye and the man is not a target.
      const skip=shoulder.back*eye.back+.35,a={u:from.u+fu*c*skip,v:from.v+fv*c*skip,h:from.h+n*skip}
      let t=cover(a.u,a.v,a.h,ru,rv,rh)?.t??1,man=-1
      if(a.h+rh*t<0)t=a.h/-rh
      s.men.forEach((o,i)=>{const hit=o.out||o.team===m.team?undefined:strikes(o,a.u,a.v,a.h,ru,rv,rh);if(hit!==undefined&&hit<t){t=hit;man=i}})
      return {u:a.u+ru*t,v:a.v+rv*t,h:a.h+rh*t,man}
    },
    dispose(){live.state=live.board=undefined;view.dispose();crowd.dispose()}
  }
}
const ears={u:0,v:0}
const near=(u:number,v:number)=>Math.hypot(u-ears.u,v-ears.v)
/** The nearest man of the other side to the middle of the screen that a ball could reach, for a thumb that can't aim as a mouse does. */
export function nearest(s:Sight,m:Sight['men'][number],yaw:number,h:number){
  let best:{turn:number,rise:number,far:number}|undefined
  for(const o of s.men){
    if(o.out||o.team===m.team)continue
    const du=o.u-m.u,dv=o.v-m.v,far=Math.hypot(du,dv),a=Math.atan2(du,dv)-yaw,turn=Math.atan2(Math.sin(a),Math.cos(a)),to=mostly(o)*.68
    if(far>28||Math.abs(turn)>.16+.5/far||best&&Math.abs(best.turn)<Math.abs(turn)||cover(m.u,m.v,h,du,dv,to-h))continue
    best={turn,rise:to-h,far}
  }
  return best
}

/** Somebody else's round from the stands or the touchline. */
export function watch(lobby:Lobby<Mirror>,scene:Scene,pastimes:Pastimes):Watch<Mirror>{
  const {ui}=lobby,show=paintballShow(scene,()=>ui.audio)
  pastimes.close('arena')
  return {
    frame(mirror,dt){
      const s=mirror.sight(performance.now(),dt)
      if(!s)return
      const [u,v]=arenaLocal(ui.player.x,ui.player.z)
      show.hear(mirror.happenings(),s,{u,v});show.draw(s,dt);show.roar(mirror.cheers())
      show.view.names(s.men,lobby.status?.people??[],name=>lobby.name(name))
    },
    roar:show.roar,
    dispose(){show.dispose();pastimes.close()}
  }
}
