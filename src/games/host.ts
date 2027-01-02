import type {Pitch} from '../daily/eveningCard.ts'
import {spotlight} from './spotlight.ts'
import {gameMap} from './creator/routes.ts'
import {workshop} from './creator/web.ts'
import {playerStore} from '../playerSave.ts'
import {tr} from '../i18n.ts'
import type {Object3D,PerspectiveCamera,Scene} from 'three'
import type {World} from '../geography.ts'
import type {Player} from '../motion.ts'
import type {Traffic} from '../traffic.ts'
import type {Person} from '../footTraffic.ts'
import type {Place,Point} from '../types.ts'
import type {Caller} from '../map.ts'
import {device} from '../deviceProfile.ts'
import {walkGuide} from '../polyakWalk.ts'
import {along} from '../navigation.ts'
import type {createDesk} from './index.ts'
import {telemetry} from '../telemetry.ts'
import {giverMark} from './giverMark.ts'
import {givers as homeGivers,waiting,type Giver} from './givers.ts'
import {marks,places,spotAt,spots,type Quick,type Spot} from './spots.ts'
import {town} from '../towns.ts'
import {parse,storageKey} from './progress.ts'
import type {Input,Operator,Stage} from './types.ts'

// The only part of the games that ships with the start-up code. It lends
// the city to them and loads the rest when the player first asks.
interface Panel{
  player:Player
  sky:{hour:number;weather:string}
  atlas:{games?:ReturnType<typeof gameMap>;callers?:()=>readonly Caller[];goal:Point|undefined;guide?:ReturnType<typeof walkGuide>}
  openFinds?:()=>void
  paused:boolean
  traffic:boolean
  last:number
  audio?:AudioContext
  touch:boolean
  operator?:Operator
  rally?:{readonly live:boolean;readonly taking:boolean;readonly checkpoints:ReturnType<NonNullable<Stage['rally']>>}
  modes?:{of(id:'football'):Pitch|undefined;readonly titles:readonly string[];readonly offers:ReturnType<NonNullable<Stage['modes']>>}
  openGames?:()=>void
  talk?:{readonly offer:string|undefined;use():void}
  toast(text:string):void
  release():void
  mode():void
}
// An arrow a few metres ahead spins at speed. Aim further down the street.
function guideTo(pos:Point,path:Point[]){
  const guide=walkGuide(pos,path)
  return {...guide,next:along(guide.path,28)}
}

// The voice carries further to someone at the wheel by the kerb.
const earshot=(drive:boolean)=>drive?8.5:3.6
export function gameHost(ui:Panel,world:World,scene:Scene,camera:PerspectiveCamera,jump:(place:Place)=>void,traffic:Traffic,cast:Person[],compile:(group:Object3D)=>Promise<unknown>,alone:(on:boolean)=>void){
  let desk:ReturnType<typeof createDesk>|undefined,loading=false,saved:{hour:number;weather:string}|undefined,quiet=false
  const look:[number,number]=[0,0],input:Input={x:0,y:0,lift:0,act:false,look}
  let down=false
  const operator:Operator=({f,s,lift,act,keys,look:[a,b]})=>{
    look[0]+=a;look[1]+=b
    const has=(k:string)=>Number(keys.has(k))
    input.x=Math.max(-1,Math.min(1,s+has('ArrowRight')-has('ArrowLeft')));input.y=f
    input.lift=Math.max(-1,Math.min(1,lift+has('ArrowUp')-has('ArrowDown')))
    input.keys=keys
    if(act&&!down)input.act=true
    down=act
  }
  // The pause menu owns the clock and the forecast, so go through its fields.
  const field=(id:string)=>document.getElementById(id) as HTMLInputElement
  const weather=(hour:number,name:string)=>{
    field('weather').value=name;field('time').value=String(hour)
    field('time').dispatchEvent(new Event('input'))
  }
  const stage:Stage={
    player:ui.player,world,scene,camera,traffic,cast,touch:ui.touch,mobile:device.mobile,root:document.getElementById('ui')!,
    calm:matchMedia('(prefers-reduced-motion: reduce)').matches,
    jump(place){jump(place);ui.release();ui.mode();ui.atlas.goal=undefined},
    seated:()=>ui.mode(),
    toast:text=>ui.toast(text),
    audio:()=>ui.audio,
    finds:()=>ui.openFinds?.(),
    rally:()=>ui.rally?.checkpoints,
    modes:()=>ui.modes?.offers??[],
    drifting:()=>!!ui.rally?.taking,
    guide(pos,path){
      if(!path){ui.atlas.goal=undefined;return}
      const end=path.at(-1)!
      if(ui.atlas.goal?.[0]!==end[0]||ui.atlas.goal[1]!==end[1])ui.atlas.goal=end
      ui.atlas.guide=guideTo(pos,path)
    },
    weather(hour,name){saved??={hour:ui.sky.hour,weather:ui.sky.weather};weather(hour,name)},
    restoreWeather(){if(saved)weather(saved.hour,saved.weather);saved=undefined},
    closedRoads(){
      const previous=ui.traffic
      alone(true)
      ui.traffic=false
      return ()=>{ui.traffic=previous;alone(false)}
    },
    moving(on){
      alone(on)
      if(on){quiet=!ui.traffic;ui.traffic=true}else if(quiet){quiet=false;ui.traffic=false}
    },
    wear(vehicle){traffic.worn=vehicle},
    hold(on){
      if(on){
        if(document.pointerLockElement)document.exitPointerLock()
        ui.release();ui.paused=true
      }else{ui.paused=!!document.querySelector('dialog[open]');ui.last=0;ask()}
    },
    operate(on){
      ui.mode()
      const locked=document.body.classList.contains('trial')
      for(const control of document.querySelectorAll<HTMLInputElement>('#pane-world button,#pane-world input,#model,#traffic'))control.disabled=locked
      ;(document.getElementById('model') as HTMLSelectElement).selectedIndex=ui.player.model
      field('traffic').checked=ui.traffic
      ui.operator=on?operator:undefined
      input.x=input.y=input.lift=0;input.act=down=false;look[0]=look[1]=0
      ui.atlas.goal=undefined
      if(!on&&camera.fov!==62){camera.fov=62;camera.updateProjectionMatrix()}
    }
  }
  // The people in the street need only the stars. Until the games load,
  // those come from the saved record.
  let saved0:ReturnType<typeof parse>|undefined
  const stars=(id:string)=>desk?desk.progress.stars(id):saved0?.best[id]?.stars??0
  const givers=town?[]:homeGivers
  let callers:Giver[]=[],near:Giver|undefined,since=1
  const ask=()=>{callers=givers.filter(g=>waiting(g,stars))}
  try{saved0=parse(playerStore.getItem(storageKey))}catch{saved0=undefined}// Blocked storage: everyone starts afresh.
  ask()
  if(typeof window!=='undefined')window.addEventListener('zp-progress-restored',()=>{
    try{saved0=parse(playerStore.getItem(storageKey))}catch{saved0=undefined}
    ask()
  })
  // Calling the whole city needs the city's server.
  const startable=(id:Quick)=>id!=='checkpoints'||!!ui.rally?.checkpoints
  // Every game waits on the map next to the people with a task. They stay out
  // of `callers`: those turn to the player in the street and wear an arrow.
  const all=():Caller[]=>town?[]:[...callers,...marks({open:startable,givers:givers.filter(g=>!callers.includes(g)),
    done:g=>g.tasks.some(id=>stars(id)>0),shift:g=>g.tasks.includes('shift-1')&&stars('shift-1')>0,
    modes:ui.modes?.titles??[],picked:id=>{telemetry?.used('spot','marker-'+id)}})]
  ui.atlas.callers=all
  let offer:Spot|undefined
  const invitation=document.createElement('button')
  invitation.id='myruStart'
  invitation.hidden=true
  invitation.onclick=()=>void open(undefined,offer?.id,'road')
  // The shared column keeps it below the event card instead of underneath it.
  ;(document.getElementById('news')??stage.root).append(invitation)
  const invite=()=>{
    const p=ui.player,idle=!desk?.running&&!p.ride&&!p.trip&&!p.craft?.active&&!p.belowStreet&&!p.seat&&!p.inClub&&!p.swim
    // The city's own drift on the square goes first.
    offer=idle&&!town?spotAt(ui,id=>startable(id)&&!(id==='meet'&&ui.rally?.live)):undefined
    invitation.hidden=!offer
    const text=offer?offer.text+(ui.touch?'':' · Shift + J'):''
    if(offer&&invitation.textContent!==text)invitation.textContent=text
  }
  const mark=giverMark(scene,world,stage.calm,compile)
  const listen=()=>{
    const p=ui.player,at=(g:{p:Point})=>Math.hypot(g.p[0]-p.x,g.p[1]-p.z)
    near=undefined
    // The start of a game wears the same star as a person with a task.
    let first:{p:Point}|undefined
    for(const g of [...callers,...town?[]:spots.filter(s=>startable(s.id))])if(!first||at(g)<at(first))first=g
    mark.at(first&&at(first)<170?first.p:undefined)
    if(p.trip||p.ride||p.craft?.active||p.belowStreet||p.seat||p.inClub||p.drive&&Math.abs(p.speed)>2.5)return
    for(const g of givers)if(at(g)<earshot(p.drive)&&(!near||at(g)<at(near)))near=g
  }
  ui.talk={
    get offer(){return near&&!desk?.running?tr('Поговорити · ')+near.who:undefined},
    use(){if(near)void open(near)}
  }
  let editor:ReturnType<typeof import('./creator/index.ts').creator>|undefined
  if(workshop.load)ui.atlas.games=gameMap(world.city.bounds,id=>void create(id),()=>places(all()))
  // Every task starts and ends on the streets of Запоріжжя.
  const elsewhere=()=>{
    if(town)ui.toast(tr('Ігри чекають у Запоріжжі. Поверніться туди потягом.'))
    return !!town
  }
  async function create(route?:string){
    if(elsewhere())return
    if(!workshop.load||loading||desk?.running||editor?.running)return
    loading=true
    try{
      spot?.()
      editor??=(await workshop.load()).creator(stage)
      editor.open(route)
    }catch(error){telemetry?.fault('games',error);ui.toast(tr('Завдання не завантажилися. Перевірте з’єднання'))}
    finally{loading=false}
  }
  const open=async(who?:Giver,quick?:Quick|'daily',from:'road'|'key'|'link'='key')=>{
    if(elsewhere())return
    if(loading||editor?.running||editor?.editing)return
    if(quick&&from==='road')telemetry?.used('spot','start-'+quick)
    if(quick==='checkpoints'){ui.rally?.checkpoints?.use();return}
    loading=true
    try{
      spot?.()
      desk??=(await import('./index.ts')).createDesk(stage,workshop.load?create:undefined)
      telemetry?.used('games',who?'person':quick?from:'menu')
      if(quick&&!desk.running){invitation.hidden=true;await desk.quick[quick](from)}
      else if(who&&!desk.running)desk.meet(who.who,who.host)
      else desk.open()
    }
    catch(error){console.error('games',error);telemetry?.fault('games',error);ui.toast(tr('Завдання не завантажилися. Перевірте з’єднання'))}
    finally{loading=false}
  }
  const spot=workshop.load&&!town&&!new URLSearchParams(location.search).has('creator')?spotlight(ui.touch,()=>{
    const p=ui.player
    return !loading&&!ui.paused&&!editor?.running&&!desk?.running&&!offer&&!ui.rally?.taking&&!p.ride&&!p.trip&&!p.craft?.active&&!p.belowStreet&&!p.seat&&!p.inClub&&!p.swim
  },create,()=>void open()):undefined
  // Shared links wait for the city to release its first pause before opening the workshop.
  if(workshop.load&&new URLSearchParams(location.search).has('creator')){
    const ready=()=>{
      if(document.getElementById('loading')||document.getElementById('driveStart')){setTimeout(ready,300);return}
      if(!document.querySelector('dialog[open]'))void create()
    }
    ready()
  }
  ui.openGames=()=>void open()
  // Checks that drive the game with ?qa must not meet a card they did not ask for.
  const asked=new URLSearchParams(location.search)
  if(!town&&(!asked.has('qa')||asked.has('daily')))void Promise.all([import('../daily/card.ts'),import('../daily/eveningCard.ts')]).then(([{dailyCard},{eveningCard}])=>{
    eveningCard(ui.touch,()=>ui.modes?.of('football'))
    dailyCard(ui.touch,()=>!loading&&!ui.paused&&!desk?.running&&!editor?.running&&!editor?.editing&&!ui.player.trip&&!ui.player.ride,()=>void open(undefined,'daily','road'))
  }).catch(()=>{})// The task list still has it.
  addEventListener('keydown',e=>{
    if((e.code!=='KeyJ'&&!(e.code==='Backspace'&&desk?.trial))||e.ctrlKey||e.metaKey||e.altKey||ui.paused||document.querySelector('dialog[open]'))return
    const target=e.target as HTMLElement|null
    if(target?.isContentEditable||target?.matches?.('input,textarea,select'))return
    if(e.code==='Backspace'){
      e.preventDefault()
      if(!e.repeat)desk?.restart()
    }else if(!e.repeat)void open(undefined,e.shiftKey?offer?.id??'lap':undefined,offer?'road':'key')
  })
  return {
    open:()=>open(),
    startTrial:()=>open(undefined,'lap','link'),
    /** A game that is started at its own place and not from the list. */
    async play(get:()=>Promise<Parameters<NonNullable<typeof desk>['begin']>[0]>){
      if(loading||desk?.running||editor?.running)return
      loading=true
      try{
        desk??=(await import('./index.ts')).createDesk(stage)
        desk.begin(await get())
      }catch(error){console.error('games',error);telemetry?.fault('games',error);ui.toast(tr('Не вдалося завантажити гру. Перевірте з’єднання'))}
      finally{loading=false}
    },
    get trial(){return !!desk?.trial},
    get desk(){return desk},
    get running(){return !!desk?.running||!!editor?.running},
    frame(dt:number,elapsed=dt){
      if(editor?.running){if(!ui.paused)editor.frame(dt);return}
      if(!ui.paused){
        if(since+dt>.2)invite()
        since+=dt
        if(since>.2){since=0;if(desk?.running){near=undefined;mark.at(undefined)}else listen()}
        mark.frame(dt,camera)
      }
      if(!desk?.running||ui.paused)return
      desk.frame(dt,input,elapsed)
      input.act=false;look[0]=look[1]=0
    },
    // A game may move the camera the follow rig has just placed. Returns
    // whether the player's own body is out of the picture.
    look(dt:number,obscured:boolean){
      if(!desk?.captures)return obscured
      desk.look(camera,ui.paused?0:dt)
      return true
    }
  }
}
