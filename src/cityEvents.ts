import type {Object3D,PerspectiveCamera,Scene} from 'three'
import type {Controls} from './control.ts'
import type {World} from './geography.ts'
import type {multiplayer} from './multiplayer.ts'
import type {FireworkPlay} from './newYear/fireworkPlay.ts'
import {telemetry} from './telemetry.ts'
import {checkpointField} from './rally/checkpointField.ts'
import {RallyPlay} from './rally/rally.ts'
import type {Links} from './fiveaside/lobby.ts'

/** Connects the events the relay runs for a whole city to the interface.
 * Call it before the session starts: the first welcome already carries a running event. */
export function cityEvents(ui:Controls,scene:Scene,world:World,compile:(group:Object3D)=>Promise<unknown>,links:{
  fireworks?:FireworkPlay
  session:()=>ReturnType<typeof multiplayer>
  // Another game has the player.
  busy:()=>boolean
  play:Links['play']
  camera:PerspectiveCamera
}){
  const {fireworks,session,busy,play,camera}=links
  ui.onFireworksClock=now=>fireworks?.sync(now)
  ui.onFireworks=(event,mine,tabs)=>fireworks?.offer(event,mine,tabs)
  ui.onFireworksWait=until=>fireworks?.wait(until)
  // The welcome may come before the code does.
  const early:((lobby:NonNullable<Controls['football']>)=>void)[]=[]
  ui.onFootball=run=>{if(ui.football)run(ui.football);else early.push(run)}
  void import('./fiveaside/lobby.ts').then(({Lobby})=>{
    const lobby=ui.football=new Lobby(ui,{scene,busy,play,send:message=>session()?.football(message)??false})
    for(const run of early.splice(0))run(lobby)
  }).catch(error=>{telemetry?.fault('games',error)})
  // Paintball is on trial: only an address with ?paintball loads it and tells the relay so.
  if(new URLSearchParams(location.search).has('paintball')){
    const waiting:((lobby:NonNullable<Controls['paintball']>)=>void)[]=[]
    ui.onPaintball=run=>{if(ui.paintball)run(ui.paintball);else waiting.push(run)}
    void import('./paintball/lobby.ts').then(({Lobby})=>{
      const lobby=ui.paintball=new Lobby(ui,{scene,world,camera,busy,play,send:message=>session()?.paintball(message)??false})
      for(const run of waiting.splice(0))run(lobby)
    }).catch(error=>{telemetry?.fault('games',error)})
  }
  return ui.rally=new RallyPlay(ui,{send:(kind,act)=>session()?.rally(kind,act)??false,busy,dismissFireworks:()=>fireworks?.dismiss()??false,checkpoints:checkpointField(scene,world,compile)})
}
