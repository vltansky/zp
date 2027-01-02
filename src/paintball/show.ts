import {Vector3,type PerspectiveCamera} from 'three'
import type {crowdSound} from '../fiveaside/crowdSound.ts'
import {tr} from '../i18n.ts'
import {knock} from '../pastimes/thud.ts'
import {eyeOf} from './aim.ts'
import {teamTone,type PaintControls} from './controls.ts'
import {base,toward} from './field.ts'
import {standing} from './figures.ts'
import {ballOf,clamp,fly,most,step,turnTo,type Ball,type Happening,type Phase,type Shot,type State,type Tally} from './rules.ts'
import {flagTone,word,type PaintScene} from './scene.ts'

// The picture and the sound of a match, whoever runs it: the page itself (run.ts),
// or the relay for a player (onlineRun.ts) or a spectator (watch.ts). Balls fly
// here on their own from the shot; paint on a player waits for the word «hit».

/** One moment of a match as the eye sees it. */
export interface Sight{
  men:readonly {u:number,v:number,vu:number,vv:number,yaw:number,pitch:number,team:0|1,place:number,state:State}[]
  flag:{u:number,v:number,holder:number}
  /** Seconds of the match and of this round. */
  phase:Phase,clock:number,round:number,score:readonly [number,number]
}
type Flying=Ball&{behind:number}

/** `mine` is the place of the person at this screen; a spectator has none. */
export function matchShow(view:PaintScene,crowd:ReturnType<typeof crowdSound>,mine?:number,controls?:PaintControls){
  const team:0|1=mine===undefined||mine<most?0:1
  let balls:Flying[]=[],spare=0,round='',lastOut=-1,wasOut=false
  const out=new Float32Array(most*2).fill(9),eye=new Vector3(),look=new Vector3(),fly0={u:0,v:0,h:0,fresh:true}
  const name=(i:number)=>i===mine?tr('Ви'):word(i<most?0:1)
  return {
    /** Balls that leave their barrels now. */
    fire(list:readonly Shot[],at:{u:number,v:number},audio?:AudioContext){
      for(const s of list){
        balls.push({...ballOf(s,s.man<most?0:1),behind:s.lead})
        knock('throw',audio,Math.hypot(s.u-at.u,s.v-at.v)*.7,s.man===mine?9:5)
        knock('bounce',audio,Math.hypot(s.u-at.u,s.v-at.v),s.man===mine?1:.6)
      }
    },
    hear(list:readonly Happening[],s:Sight,at:{u:number,v:number},audio?:AudioContext){
      for(const h of list){
        const near=(u:number,v:number)=>Math.hypot(u-at.u,v-at.v)
        if(h.kind==='hit'){
          const ball=balls.find(b=>b.man===h.man&&b.n===h.n),m=s.men[h.who],by=s.men[h.man]
          balls=balls.filter(b=>b!==ball)
          out[h.who]=0
          const du=ball?.du??m.u-by.u,dv=ball?.dv??m.v-by.v
          view.splash(h.man<most?0:1,{u:m.u+(h.u-m.u)*.62,v:m.v+(h.v-m.v)*.62,h:h.h,what:'man',who:h.who,top:false},du,dv,h.who,1.5)
          knock('snow',audio,near(h.u,h.v),1.4)
          if(h.man===mine){controls?.hit();knock('checkpoint',audio,0,.8);controls?.say(tr('Влучно!'),'',.7)}
          if(h.who===mine){lastOut=h.man;controls?.paint();controls?.say(tr('Вас зафарбували'),tr('За мить ви знову на старті'),2.4)}
        }else if(h.kind==='take'){
          knock('checkpoint',audio,0,1)
          if(mine===undefined)continue
          if(h.man===mine)controls?.say(tr('Прапорець у вас!'),tr('Несіть його на чужу базу'),2.2)
          else if(h.man<most===(team===0))controls?.say(tr('Наш прапорець!'),tr('Прикривайте того, хто несе'),1.5)
          else controls?.say(tr('Прапорець у них!'),tr('Фарбуйте того, хто несе'),1.5)
        }else if(h.kind==='drop')knock('wood',audio,near(s.flag.u,s.flag.v),.6)
        else if(h.kind==='go'){crowd.whistle(1);controls?.say(tr('Вперед!'),tr('Фарбуйте чужих. Несіть прапорець на їхню базу.'),2.4)}
        else if(h.kind==='time'){crowd.whistle(2);controls?.say(tr('Час раунду вийшов'),tr('Прапорець повертається в центр'),2)}
        else if(h.kind==='score'){
          crowd.whistle(2);knock('checkpoint',audio,0,1.6)
          const ours=h.man<most===(team===0)
          controls?.say(mine===undefined?word(h.man<most?0:1)+'!':ours?tr('Прапорець на базі!'):tr('Вони донесли'),name(h.man)+' · '+s.score.join('–'),2.8)
        }else if(h.kind==='full')crowd.whistle(3)
      }
    },
    draw(s:Sight,dt:number,camera:PerspectiveCamera){
      // A new round begins with a clean field and nobody's old balls.
      const now=s.phase+s.score.join()
      if(s.phase==='ready'&&round!==now){balls=[];view.clear();fly0.fresh=true;controls?.face(team?Math.PI:0)}
      round=now
      spare=Math.min(.2,spare+dt)
      const live=(i:number)=>s.men[i].state==='in'
      while(spare>=step){
        spare-=step
        balls=balls.filter(b=>{
          // A ball that began a moment ago on the relay hurries from the barrel to where it is.
          for(let k=b.behind>0?2:1;k--;){
            const end=fly(b,s.men,i=>live(i)&&s.men[i].team!==b.team)
            if(end){
              // On a player only a small splash: whether he is painted the relay says.
              view.splash(b.team,end,b.du,b.dv,end.what==='man'?-2:-1,end.what==='man'?.35:1)
              if(end.what==='man')view.clean(-2)
              return false
            }
          }
          if(b.behind>0)b.behind--
          return b.left>0
        })
      }
      s.men.forEach((m,i)=>{
        if(m.state==='out')out[i]+=dt
        else{if(out[i]<9)view.clean(i);out[i]=9}
        if(m.state==='out'&&out[i]>=9)out[i]=9+dt
        if(m.state==='out'&&out[i]>standing)view.clean(i)
      })
      const mineOut=mine!==undefined&&s.men[mine].state==='out'
      if(wasOut&&!mineOut){fly0.fresh=true;controls?.face(team?Math.PI:0)}
      wasOut=mineOut
      view.frame(dt,s.men.map((m,i)=>({...m,y:view.ground(m.u,m.v),out:out[i]>=9?9:out[i],
        // Safe players blink until they can be painted again.
        ...m.state==='safe'&&i!==mine&&s.phase==='play'&&Math.floor(s.round*8)%3===0&&{state:'bench' as const}})),balls,s.flag,camera)
      if(mine===undefined||!controls)return
      // Where to run: the flag, or with it the mat of the other side.
      const have=s.flag.holder===mine,mate=s.flag.holder>=0&&s.men[s.flag.holder].team===team,play=s.phase==='play'
      const goal=have||mate&&!have?{u:toward(team)*base.u,v:0}:s.flag,far=Math.hypot(goal.u-s.men[mine].u,goal.v-s.men[mine].v)
      controls.mark(play&&!mineOut?view.screen(camera,goal.u,goal.v,have||mate?1.2:2.6):undefined,(have||mate?tr('Сюди'):tr('Прапорець'))+' '+Math.round(far)+tr(' м'),have||mate?teamTone[1-team]:flagTone)
    },
    look(camera:PerspectiveCamera,s:Sight|undefined,dt:number,calm:boolean){
      if(!s||mine===undefined||!controls)return
      const m=s.men[mine],{view:v}=controls,wide=camera.aspect>=1
      if(m.state==='out'){
        // Over the field, towards the one who painted me, until the next start.
        const by=s.men[lastOut],far=clamp(out[mine],0,3),home=-toward(team)*(base.u+5)
        const to={u:m.u+(home-m.u)*clamp((far-.9)/1.4,0,1),v:m.v*(1-clamp((far-.9)/1.4,0,1)),h:2.4+far*1.6}
        const yaw=by&&far<.9?Math.atan2(by.v-m.v,by.u-m.u):team?Math.PI:0,k=fly0.fresh?1:1-Math.exp(-dt*(calm?2.5:4))
        if(!calm||fly0.fresh){v.yaw+=turnTo(v.yaw,yaw)*k}
        const want={u:to.u-Math.cos(v.yaw)*4,v:to.v-Math.sin(v.yaw)*4,h:to.h}
        fly0.u+=(want.u-fly0.u)*k;fly0.v+=(want.v-fly0.v)*k;fly0.h+=(want.h-fly0.h)*k;fly0.fresh=false
        view.world(fly0.u,fly0.v,fly0.h,eye);view.world(fly0.u+Math.cos(v.yaw)*9,fly0.v+Math.sin(v.yaw)*9,.9,look)
      }else{
        const e=eyeOf(m,v),c=Math.cos(v.pitch)
        Object.assign(fly0,e,{fresh:false})
        view.world(e.u,e.v,e.h,eye)
        // The height of the ground may differ there; the line of sight must not.
        const low=view.ground(m.u,m.v)-view.ground(e.u,e.v)
        eye.y+=low
        const ahead=view.world(e.u+Math.cos(v.yaw)*c,e.v+Math.sin(v.yaw)*c,0,look)
        ahead.y=eye.y+Math.sin(v.pitch)
      }
      camera.position.copy(eye)
      const fov=wide?64:78
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
      camera.lookAt(look);camera.updateMatrixWorld()
    },
    get balls(){return balls.length},
    dispose(){view.dispose();crowd.dispose()}
  }
}
/** The rows of the result page. */
export const tallyRows=(t:Tally):[string,string][]=>[[tr('Влучання'),String(t.hits)],[tr('Прапорці'),String(t.flags)],
  [tr('Вас зафарбували, разів'),String(t.painted)],[tr('Точність'),t.shots?Math.round(t.hits/t.shots*100)+' %':'–']]
export const verdict=(ours:number,theirs:number,hits=0)=>ours>theirs||ours===theirs&&hits>0?tr('Перемога!'):ours<theirs||hits<0?tr('Поразка'):tr('Нічия')
