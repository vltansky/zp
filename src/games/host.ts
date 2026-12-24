import type {PerspectiveCamera,Scene} from 'three'
import type {World} from '../geography.ts'
import type {Player} from '../motion.ts'
import type {Traffic} from '../traffic.ts'
import type {Place,Point} from '../types.ts'
import {distance} from '../geography.ts'
import {device} from '../deviceProfile.ts'
import {walkGuide} from '../polyakWalk.ts'
import type {createDesk} from './index.ts'
import type {Operator,Stage} from './types.ts'

// The only part of the games that ships with the start-up code. It lends
// the city to them and loads the rest when the player first asks.
interface Panel{
  player:Player
  sky:{hour:number;weather:string}
  atlas:{goal:Point|undefined;guide?:ReturnType<typeof walkGuide>}
  paused:boolean
  traffic:boolean
  last:number
  touch:boolean
  operator?:Operator
  openGames?:()=>void
  toast(text:string):void
  release():void
  mode():void
}
// An arrow a few metres ahead spins at speed. Aim further down the street.
const lead=28
function guideTo(pos:Point,path:Point[]){
  const guide=walkGuide(pos,path)
  let left=lead,next=guide.path.at(-1)!
  for(let i=1;i<guide.path.length;i++){
    const a=guide.path[i-1],b=guide.path[i],d=distance(a,b)
    if(d>=left&&d){next=[a[0]+(b[0]-a[0])*left/d,a[1]+(b[1]-a[1])*left/d];break}
    left-=d
  }
  return {...guide,next}
}

export function gameHost(ui:Panel,world:World,scene:Scene,camera:PerspectiveCamera,jump:(place:Place)=>void,traffic:Traffic){
  let desk:ReturnType<typeof createDesk>|undefined,loading=false,saved:{hour:number;weather:string}|undefined,quiet=false
  const input={x:0,y:0,lift:0,act:false}
  let down=false
  const operator:Operator=({f,s,lift,act,keys})=>{
    const has=(k:string)=>Number(keys.has(k))
    input.x=Math.max(-1,Math.min(1,s+has('ArrowRight')-has('ArrowLeft')));input.y=f
    input.lift=Math.max(-1,Math.min(1,lift+has('ArrowUp')-has('ArrowDown')))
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
    player:ui.player,world,scene,camera,traffic,touch:ui.touch,mobile:device.mobile,root:document.getElementById('ui')!,
    calm:matchMedia('(prefers-reduced-motion: reduce)').matches,
    jump(place){jump(place);ui.release();ui.mode();ui.atlas.goal=undefined},
    toast:text=>ui.toast(text),
    guide(pos,path){
      if(!path){ui.atlas.goal=undefined;return}
      const end=path.at(-1)!
      if(ui.atlas.goal?.[0]!==end[0]||ui.atlas.goal[1]!==end[1])ui.atlas.goal=end
      ui.atlas.guide=guideTo(pos,path)
    },
    weather(hour,name){saved??={hour:ui.sky.hour,weather:ui.sky.weather};weather(hour,name)},
    restoreWeather(){if(saved)weather(saved.hour,saved.weather);saved=undefined},
    moving(on){
      if(on){quiet=!ui.traffic;ui.traffic=true}else if(quiet){quiet=false;ui.traffic=false}
    },
    hold(on){
      if(on){
        if(document.pointerLockElement)document.exitPointerLock()
        ui.release();ui.paused=true
      }else{ui.paused=!!document.querySelector('dialog[open]');ui.last=0}
    },
    operate(on){
      ui.operator=on?operator:undefined
      input.x=input.y=input.lift=0;input.act=down=false
      ui.atlas.goal=undefined
      if(!on&&camera.fov!==62){camera.fov=62;camera.updateProjectionMatrix()}
    }
  }
  const open=async()=>{
    if(loading)return
    loading=true
    try{desk??=(await import('./index.ts')).createDesk(stage);desk.open()}
    catch(error){console.error('games',error);ui.toast('Завдання не завантажилися. Перевірте з’єднання')}
    finally{loading=false}
  }
  ui.openGames=()=>void open()
  addEventListener('keydown',e=>{
    if(e.code!=='KeyJ'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||ui.paused||document.querySelector('dialog[open]'))return
    const target=e.target as HTMLElement|null
    if(target?.isContentEditable||target?.matches?.('input,textarea,select'))return
    void open()
  })
  return {
    open,
    get desk(){return desk},
    get running(){return !!desk?.running},
    frame(dt:number){
      if(!desk?.running||ui.paused)return
      desk.frame(dt,input)
      input.act=false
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
