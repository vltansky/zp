import type {PerspectiveCamera,Scene} from 'three'
import {arenaGrass,arenaLevel,arenaPoint} from '../arenaPlan.ts'
import {tr} from '../i18n.ts'
import {arenaLocal} from '../matchday/guide.ts'
import {live} from '../matchday/live.ts'
import type {Figure,MatchState} from '../matchday/match.ts'
import {crowdSound} from '../modes/crowdSound.ts'
import type {Lobby} from '../modes/lobby.ts'
import type {Watch} from '../modes/page.ts'
import type {Pastimes} from '../pastimes/index.ts'
import {snowScene} from '../pastimes/snowScene.ts'
import {knock} from '../pastimes/thud.ts'
import type {Mirror,Sight} from './mirror.ts'
import {frozen,side,targetOf,toward,type Happening} from './rules.ts'
import {screen,screenClock,snowfightScene} from './scene.ts'

// The picture and the sound of a snow fight, for somebody in it and for somebody
// who watches. The figures, the stands and the score screen are those of the stadium.

export const teams=[()=>tr('Зелені'),()=>tr('Жовті')] as const
const mix=(a:number,b:number,k:number)=>a+(b-a)*k

/** `mine` is the place of the person at this screen; a spectator has none. */
export function fightShow(scene:Scene,audio:()=>AudioContext|undefined,say?:(title:string,text:string,seconds:number)=>void,mine?:number){
  const view=snowfightScene(),powder=snowScene(.085),crowd=crowdSound(audio),team=mine===undefined||mine<side?0:1
  scene.add(view.group,powder.mesh)
  // The long sleeves and gloves of the two keepers' kits, without numbers.
  const figures:Figure[]=Array.from({length:side*2},(_,i)=>({u:0,v:0,visible:true,number:-1,kit:i<side?1:3,poseAt:0,roll:0,face:[0,1]}))
  const mood={home:0,away:0,roarHome:0,roarAway:0,north:.3,south:.2},eye={u:0,v:0,fresh:true}
  const shown:MatchState={phase:'first',minute:0,half:0,clock:'',score:[0,0],ball:[0,0,0],ballSize:0,figures,mood}
  let cheer=0
  live.board={...screen}
  live.state=()=>shown
  return {
    view,
    draw(s:Sight,dt:number){
      s.men.forEach((m,i)=>{
        const f=figures[i]
        f.u=m.u;f.v=m.v;f.face=[m.fu,m.fv]
        f.pose=frozen(m)?undefined:m.swing<.3?'clap':s.phase==='round'&&s.won===m.team?'celebrate':undefined
      })
      shown.score=s.score
      shown.clock=live.board!.clock=screenClock(s.round,s.phase==='full')
      mood.home=s.won===0?cheer:0;mood.away=s.won===1?cheer:0
      cheer=Math.max(0,cheer-dt/5)
      crowd.swell(Math.min(1,.15+cheer),dt===0)
      view.draw(s.men,mine,mine===undefined||s.phase!=='play'||frozen(s.men[mine])?undefined:targetOf(s.men,s.men[mine]))
      powder.frame(dt,s.balls.map(b=>{const [x,z]=arenaPoint(b.u,b.v);return {x,y:arenaGrass+b.h,z,age:b.id,delay:0}}))
    },
    roar(n:number){if(n)cheer=Math.min(1,cheer+n*.15)},
    /** `at` is where the listener stands on the pitch. */
    hear(list:readonly Happening[],s:Sight,at:{u:number,v:number}){
      for(const h of list){
        const m=s.men[h.man??h.by??0],far=Math.hypot(m.u-at.u,m.v-at.v)
        if(h.kind==='throw')knock('throw',audio(),far,1)
        else if(h.kind==='hit'||h.kind==='freeze'){
          knock('snow',audio(),far,1);cheer=Math.max(cheer,h.kind==='freeze'?.4:.1)
          const [x,z]=arenaPoint(m.u,m.v)
          powder.hit({x,y:arenaGrass+1.2,z,nx:0,ny:.6,nz:0,speed:15,what:'body'},arenaGrass)
          if(h.kind==='freeze'&&h.man===mine)say?.(tr('Вас заморозили'),tr('Свій поруч — і ви відтанете'),3)
          else if(h.kind==='freeze'&&h.by===mine)say?.(tr('Заморожено!'),tr('Влучний кидок'),1.3)
        }else if(h.kind==='thaw'){
          knock('bounce',audio(),far,1)
          if(h.man===mine)say?.(tr('Ви знову в бою'),tr('Ще одне влучання — і знову лід'),2)
          else if(h.by===mine)say?.(tr('Врятували свого!'),tr('Він знову в бою'),1.5)
        }else if(h.kind==='start'){crowd.whistle(1);say?.(tr('Бій!'),tr('Заморозьте всіх суперників'),1.6)}
        else if(h.kind==='round'){
          cheer=1;crowd.whistle(2)
          say?.(h.man===undefined?tr('Раунд без переможця'):h.man===team?tr('Раунд ваш!'):tr('Раунд за суперником'),s.score.join('–'),3)
        }else if(h.kind==='end')crowd.whistle(3)
      }
    },
    look(camera:PerspectiveCamera,dt:number,calm:boolean){
      const me=figures[mine??0],d=toward(team),tall=camera.aspect<1,k=eye.fresh?1:1-Math.exp(-dt*(calm?5:8))
      eye.fresh=false
      eye.u=mix(eye.u,me.u*.9,k);eye.v=mix(eye.v,me.v,k)
      const [x,z]=arenaPoint(eye.u,eye.v-(tall?9.5:8)*d),[tx,tz]=arenaPoint(eye.u,eye.v+(tall?4:5)*d)
      camera.position.set(x,arenaLevel+(tall?9.5:7),z)
      const fov=tall?66:55
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
      camera.lookAt(tx,arenaLevel+.6,tz)
      camera.updateMatrixWorld()
    },
    dispose(){
      live.state=live.board=undefined
      view.dispose();crowd.dispose()
      powder.mesh.removeFromParent();powder.mesh.geometry.dispose();(powder.mesh.material as {dispose():void}).dispose();powder.mesh.dispose()
    }
  }
}

/** Somebody else's fight from the stands or the touchline. */
export function watch(lobby:Lobby<Mirror>,scene:Scene,pastimes:Pastimes):Watch<Mirror>{
  const {ui}=lobby,show=fightShow(scene,()=>ui.audio)
  pastimes.close('arena')
  return {
    frame(mirror,dt){
      const s=mirror.sight(performance.now(),dt)
      if(!s)return
      const [u,v]=arenaLocal(ui.player.x,ui.player.z)
      show.draw(s,dt);show.hear(mirror.happenings(),s,{u,v});show.roar(mirror.cheers())
      show.view.names(s.men,lobby.status?.people??[],name=>lobby.name(name))
    },
    roar:show.roar,
    dispose(){show.dispose();pastimes.close()}
  }
}
