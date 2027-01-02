import * as T from 'three'
import {arenaCentre,arenaDisplay,arenaTilt,stands,type ScoreInfo} from '../arenaPlan.ts'
import {device} from '../deviceProfile.ts'
import type {World} from '../geography.ts'
import {tr} from '../i18n.ts'
import type {Player} from '../motion.ts'
import type {Deed,Pastimes} from '../pastimes/index.ts'
import {clock,fanMeshes,findScans,type FanWrite,type Scan} from './fans.ts'
import {handFlag} from './handFlag.ts'
import {matchHud} from './hud.ts'
import {bakeAtlas,cards} from './impostors.ts'
import {boardInfo,createMatch,loopLength,type MatchState} from './match.ts'
import {backLetters,scarfMap} from './paint.ts'
import {footballer,players} from './players.ts'
import {bakePoses} from './poses.ts'
import {banners,crowdFlags,smoke} from './props.ts'
import {matchdayForced,matchWindow} from './schedule.ts'
import {attendance} from './attendance.ts'
import {openModes} from '../modes/list.ts'
import {live} from './live.ts'
import {layout,type Group,type Look} from './stadium.ts'

// Live hourly Ukrainian Super Cup 2010 (Shakhtar 7–1 Tavriya) at Slavutych Arena.
// Loaded lazily when the hourly match window is active (or ?matchday is set)
// and the player is near the stadium.

type Walker={body:T.Group;arms:T.Group;animations:T.AnimationClip[];passers:{group:T.Group};heading:number}
type Options={scene:T.Scene;renderer:T.WebGLRenderer;world:World;walker:Walker;parent:T.Group;pastimes:Pastimes;calm:boolean;stats:{draws:number;triangles:number}
  /** Starts a game of src/games at its own place. */
  play(get:()=>Promise<{job:import('../games/index.ts').Job;game:import('../games/types.ts').Game}>):Promise<void>
  /** Games with other people that are played here, src/modes. */
  modes?():{deed(beside:boolean):{deed?:Deed}|undefined}|undefined}
/** Visitors play here themselves, so the stadium is there without the hourly match too. */
const open=openModes.length>0

const budget=device.mobile?{fans:84,near:2.4,home:20,away:12,cell:24,flags:6}:{fans:260,near:3.6,home:32,away:16,cell:40,flags:11}
let fanLimit=budget.fans
const calmCrowd={home:0,away:0,roarHome:0,roarAway:0,north:.3,south:.2}
const north=stands.find(s=>s.name==='north')!
const cos=Math.cos(arenaTilt),sin=Math.sin(arenaTilt)
/** Position along the north stand and out from its front wall. */
function northFrame(x:number,z:number){
  const a=x-arenaCentre[0],b=z-arenaCentre[1],u=a*cos-b*sin,v=a*sin+b*cos
  return {a:north.shift-u,d:-v-north.front}
}
const inStand=(p:Player)=>{
  const {a,d}=northFrame(p.x,p.z)
  return !p.drive&&!p.trip&&!p.seat&&Math.abs(a)<north.half+.5&&d>-1.6&&d<north.back
}

function dress(scans:Scan[],looks:ReturnType<typeof layout>['looks']):Look[]{
  const groups:Record<Group,number[]>={man:[],manPlain:[],woman:[],womanPlain:[]}
  scans.forEach((s,i)=>groups[s.female?s.dyed?'woman':'womanPlain':s.dyed?'man':'manPlain'].push(i))
  const fallback:Record<Group,Group[]>={man:['man','manPlain','woman','womanPlain'],manPlain:['manPlain','man','womanPlain','woman'],
    woman:['woman','man','womanPlain','manPlain'],womanPlain:['womanPlain','woman','manPlain','man']}
  return looks.map((l,i)=>{
    const list=fallback[l.group].map(g=>groups[g]).find(g=>g.length)!
    return {...l,kind:list[i%list.length]}
  })
}

export function matchday(o:Options){
  let stage:'waiting'|'building'|'ready'|'failed'='waiting',error=''
  let overview:{from:[number,number,number];to:[number,number,number]}|undefined
  let third=false,flagOn=true,crowdOn=true,propsOn=true,playersOn=true
  let time=0,localClock=0,speedMult=1,manualClock=matchdayForced,lastX=Infinity,lastZ=Infinity
  let boardKey='',wasActive=false,lastState:MatchState|undefined,playing:MatchState|undefined
  const root=new T.Group()
  root.name='Matchday'
  root.visible=false
  o.scene.add(root)
  const {slots,looks:plainLooks,home}=layout(budget.home,budget.away)
  if(o.calm)for(const s of slots)s.jump*=.3
  const sim=createMatch()
  const hud=matchHud()
  const flarePower={value:new T.Vector2(.3,.2)}
  let fans:ReturnType<typeof fanMeshes>|undefined,c:ReturnType<typeof clock>|undefined
  let pitch:ReturnType<typeof players>|undefined
  let flag:ReturnType<typeof handFlag>|undefined,flags:ReturnType<typeof crowdFlags>|undefined
  let looks:Look[]=[],cardMeshes:T.Mesh[]=[]
  const props=new T.Group()
  let chosen:FanWrite[]=[],cut=-1,atlasSizes:string[]=[]
  const scores=new Float32Array(slots.length)
  const watch=attendance()

  async function build(scans:Scan[]){
    stage='building'
    // Without the footballer's file the stands still fill.
    const man=footballer().catch(e=>{console.warn('Matchday players failed',e);return undefined})
    const baked=bakePoses(o.walker.body,o.walker.animations)
    c=clock(baked,backLetters())
    looks=dress(scans,plainLooks)
    const scarf=scarfMap()
    fans=fanMeshes(scans,baked,c,budget.fans,scarf)
    const homeAtlas=await bakeAtlas(o.renderer,scans,baked,c,scarf,looks.slice(0,home),budget.cell)
    const awayAtlas=await bakeAtlas(o.renderer,scans,baked,c,scarf,looks.slice(home),Math.round(budget.cell*.6))
    atlasSizes=[homeAtlas,awayAtlas].map(a=>{const i=a.texture.image as {width:number;height:number};return i.width+'x'+i.height})
    cardMeshes=[cards(homeAtlas,slots.filter(s=>s.look<home),0,c),cards(awayAtlas,slots.filter(s=>s.look>=home),home,c)]
    flags=crowdFlags(budget.flags)
    props.add(flags.group,banners(c.fanTime),smoke(c.fanTime,o.calm,flarePower))
    const loaded=await man
    if(loaded)pitch=players(loaded)
    flag=handFlag(o.walker.body,o.walker.arms,o.parent,o.calm,c.fanTime)
    root.add(fans.group,...cardMeshes,props,...pitch?[pitch.group]:[])
    stage='ready'
  }

  // The close set: the fans nearest the player, those behind counting further,
  // as in fanScore() of the shaders. The rest of the seats show cards.
  function choose(x:number,z:number){
    const list:number[]=[]
    for(let i=0;i<slots.length;i++){
      const s=slots[i],rx=s.x-x,rz=s.z-z
      const score=Math.hypot(rx,rz)*(rx*Math.sin(s.yaw)+rz*Math.cos(s.yaw)<0?1.6:1)
      scores[i]=score
      if(score<40)list.push(i)
    }
    list.sort((a,b)=>scores[a]-scores[b])
    const n=Math.min(budget.fans,list.length,fanLimit)
    cut=!n?-1:list.length>n?(scores[list[n-1]]+scores[list[n]])/2:40
    chosen=list.slice(0,n).map(i=>{
      const slot=slots[i]
      // The 9000-triangle scan only within arm's reach of the eye; 2200 beyond.
      return {slot,look:looks[slot.look],near:Math.hypot(slot.x-x,slot.z-z)<budget.near}
    })
    fans!.write(chosen)
    c!.fanLod.value.set(x,z,cut,Math.max(.01,Math.min(1.6,cut*.25)))
  }

  function applyMood(s:MatchState,dt:number){
    if(!c)return
    const k=Math.min(1,dt*4+.15)
    const m=s.mood
    const bHome=1+m.home*.38,bAway=1+m.away*.38,bNeut=1+(m.home+m.away)*.08
    const lHome=Math.max(.2,1+m.home*.55),lAway=Math.max(.2,1+m.away*.55),lNeut=Math.max(.4,1+(m.home+m.away)*.15)
    c.fanBeat.value.lerp(new T.Vector3(bNeut,bHome,bAway),k)
    c.fanLift.value.lerp(new T.Vector3(lNeut,lHome,lAway),k)
    c.fanRoar.value.lerp(new T.Vector3((m.roarHome+m.roarAway)*.25,m.roarHome,m.roarAway),k)
    flarePower.value.set(
      flarePower.value.x+(m.north-flarePower.value.x)*k,
      flarePower.value.y+(m.south-flarePower.value.y)*k,
    )
  }

  function updateBoard(s:MatchState|undefined,info?:ScoreInfo){
    const display=arenaDisplay.get(o.world)
    if(!display)return
    if(!s){
      if(boardKey!=='default'){boardKey='default';display(0,0)}
      return
    }
    const key=`${s.score[0]}:${s.score[1]}:${s.clock}:${s.phase}`
    if(key!==boardKey){
      boardKey=key
      display(s.score[0],s.score[1],info??boardInfo(s))
    }
  }

  function currentClock(dt:number){
    if(manualClock){
      localClock=(localClock+dt*speedMult)%loopLength
      return {active:true,T:localClock,soon:false}
    }
    const w=matchWindow(Date.now(),false)
    // Nobody plays yet: the supporters wait round an empty pitch.
    if(w.state==='idle')return {active:open,T:0,soon:false}
    return {active:true,T:w.state==='live'?Math.min(w.seconds,loopLength-.01):0,soon:w.state==='soon'}
  }

  function frame(dt:number,cam:T.PerspectiveCamera,p:Player){
    const {active,T:matchT}=currentClock(dt)
    // Attendance counts even while the crowd is still being built.
    watch.frame(dt,p,inStand(p),flagOn,lastState?.lastGoal,!!lastState)
    if(!active){
      if(wasActive){
        wasActive=false
        root.visible=false
        if(lastState)hud.update(lastState,false,time)
        updateBoard(undefined)
      }
      return
    }
    wasActive=true
    if(stage==='waiting'){
      const scans=findScans(o.walker.passers.group)
      if(scans)build(scans).catch(e=>{stage='failed';error=String(e);console.warn('Matchday failed',e)})
      return
    }
    if(stage!=='ready'||!c||!fans)return
    time+=dt*(o.calm?.45:1)
    c.fanTime.value=time
    const away=Math.hypot(cam.position.x-arenaCentre[0],cam.position.z-arenaCentre[1])>420
    root.visible=!away
    const own=live.state?.(),waiting=!own&&open&&!manualClock&&matchWindow(Date.now(),false).state==='idle'
    const s=own??sim.state(matchT)
    if(own!==playing){playing=own;pitch?.reset()}
    lastState=s
    // A played match has its own strip.
    hud.update(s,!away&&!overview&&!own&&!waiting,time)
    if(away)return
    updateBoard(waiting?undefined:s,own?live.board:undefined)
    fans.group.visible=crowdOn
    for(const m of cardMeshes)m.visible=crowdOn
    props.visible=propsOn
    if(pitch){
      pitch.group.visible=playersOn&&!waiting
      if(pitch.group.visible)pitch.frame(s,dt,cam.position)
    }
    applyMood(waiting?{...s,mood:calmCrowd}:s,dt)
    if(Math.hypot(p.x-lastX,p.z-lastZ)>.25){lastX=p.x;lastZ=p.z;choose(p.x,p.z)}
    const [me,eye]=c.fanPocket.value
    if(!p.drive)me.set(p.x,p.y+1.64,p.z,.62);else me.set(0,0,0,0)
    if(third&&!p.drive&&!inStand(p)&&!overview)eye.set(cam.position.x,cam.position.y,cam.position.z,.75);else eye.set(0,0,0,0)
    flags?.frame(time)
  }
  // After the walker's own pose: the arm and the flag.
  function hold(cam:T.PerspectiveCamera,p:Player){
    flag?.pose(cam,time,o.walker.heading,stage==='ready'&&wasActive&&flagOn&&!overview&&inStand(p)&&!p.swim&&root.visible)
  }
  /** The chase view on foot. Inside the packed north stand, keep the normal
   * eye-level view: the rows behind climb steeply and fill a following camera. */
  function chase(cam:T.PerspectiveCamera,p:Player){
    if(overview){
      cam.position.set(...overview.from)
      cam.lookAt(new T.Vector3(...overview.to))
      cam.updateMatrixWorld()
      return true
    }
    if(!third||p.drive||p.trip||p.seat||inStand(p))return false
    const yaw=p.yaw+p.view,fx=Math.sin(yaw),fz=-Math.cos(yaw),back=3.1
    cam.position.set(p.x-fx*back-fz*.5,p.y+3.25-p.pitch*1.5,p.z-fz*back+fx*.5)
    cam.rotation.set(p.pitch-.36,-yaw,0,'YXZ')
    cam.updateMatrixWorld()
    return true
  }
  const onPitch=(p:Player)=>{
    const a=p.x-arenaCentre[0],b=p.z-arenaCentre[1]
    return !p.drive&&!p.trip&&!p.seat&&Math.abs(a*cos-b*sin)<40&&Math.abs(a*sin+b*cos)<60&&!inStand(p)
  }
  /** Beside the pitch: the city's sign-up, or bots when there is no shared city. */
  function kickabout(beside:boolean):Deed|undefined{
    const shared=o.modes?.()?.deed(beside)
    return shared?shared.deed:live.state||!openModes.includes('football')?undefined:{label:tr('Зіграти 5 на 5'),first:true,
      use(){void o.play(()=>import('../fiveaside/run.ts').then(m=>m.fiveaside(o.pastimes)))}}
  }
  o.pastimes.extra=p=>{
    if(stage!=='ready'||!wasActive)return
    if(open&&(onPitch(p)||live.state&&inStand(p)))return kickabout(onPitch(p))
    return inStand(p)?{label:flagOn?tr('Опустити прапор'):tr('Підняти прапор'),first:true,use(){flagOn=!flagOn}}:undefined
  }

  const hook={
    get stage(){return stage},
    get error(){return error},
    counts(){
      const near=chosen.filter(f=>f.near).length
      return {slots:slots.length,homeSlots:slots.filter(s=>s.look<home).length,fans3d:chosen.length,near,far:chosen.length-near,
        cards:slots.length-chosen.filter(f=>scores[slots.indexOf(f.slot)]<cut-(c?.fanLod.value.w??0)).length,
        looks:looks.length,cut,fanTriangles:fans?.triangles??0,playerTriangles:pitch?.triangles??0,atlas:atlasSizes,mobile:device.mobile}
    },
    crowd(on=true){crowdOn=on},
    /** Fewer close 3D fans, for a comparison or a slow software renderer. */
    fans(n=budget.fans){fanLimit=Math.max(0,Math.min(budget.fans,n));lastX=Infinity;return fanLimit},
    flag(on=true){flagOn=on},
    props(on=true){propsOn=on},
    players(on=true){playersOn=on},
    all(on=true){crowdOn=propsOn=flagOn=playersOn=on},
    /** Jump the match clock to any minute (0–90.75+) for QA or demos. */
    seek(minute:number){
      manualClock=true
      localClock=sim.at(minute)
      pitch?.reset()
      const s=sim.state(localClock)
      lastState=s
      updateBoard(s)
      return {minute:s.minute,clock:s.clock,score:s.score,phase:s.phase}
    },
    speed(mult=1){speedMult=Math.max(0,mult);return speedMult},
    match(){
      const s=lastState??sim.state(localClock)
      return {minute:+s.minute.toFixed(2),clock:s.clock,half:s.half,score:s.score,phase:s.phase,
        lastGoal:s.lastGoal??null,ball:s.ball,players:s.figures.length,active:wasActive,manual:manualClock}
    },
    /** Fixed elevated view for capturing the prototype in QA. */
    overview(from?:[number,number,number],to?:[number,number,number]){
      if(new URLSearchParams(location.search).has('qa'))overview=from&&to?{from,to}:undefined
    },
    camera(mode?:'first'|'third'){if(mode)third=mode==='third';return third?'third':'first'},
    stats(){return {draws:o.stats.draws,triangles:o.stats.triangles}},
  }
  const w=window as unknown as {matchday?:typeof hook;sim?:{matchday?:typeof hook}}
  w.matchday=hook
  if(w.sim)w.sim.matchday=hook
  return {frame,hold,chase,restore:()=>flag?.restore(),hook}
}
export type Matchday=ReturnType<typeof matchday>
