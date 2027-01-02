import type {Object3D,Scene} from 'three'
import type {Controls} from './control.ts'
import type {World} from './geography.ts'
import type {multiplayer} from './multiplayer.ts'
import type {FireworkPlay} from './newYear/fireworkPlay.ts'
import {telemetry} from './telemetry.ts'
import {checkpointField} from './rally/checkpointField.ts'
import {openModes} from './modes/list.ts'
import {RallyPlay} from './rally/rally.ts'
import type {Links} from './modes/lobby.ts'

/** Connects the events the relay runs for a whole city to the interface.
 * Call it before the session starts: the first welcome already carries a running event. */
export function cityEvents(ui:Controls,scene:Scene,world:World,compile:(group:Object3D)=>Promise<unknown>,links:{
  fireworks?:FireworkPlay
  session:()=>ReturnType<typeof multiplayer>
  // Another game has the player.
  busy:()=>boolean
  play:Links['play']
}){
  const {fireworks,session,busy,play}=links
  ui.onFireworksClock=now=>fireworks?.sync(now)
  ui.onFireworks=(event,mine,tabs)=>fireworks?.offer(event,mine,tabs)
  ui.onFireworksWait=until=>fireworks?.wait(until)
  if(openModes.length){
    // The welcome may come before the code does.
    const early:((hub:NonNullable<Controls['modes']>)=>void)[]=[]
    ui.onModes=run=>{if(ui.modes)run(ui.modes);else early.push(run)}
    void Promise.all([import('./modes/hub.ts'),import('./modes/pages.ts')]).then(async([{ModeHub},{pages}])=>{
      const hub=ui.modes=new ModeHub(await Promise.all(openModes.map(id=>pages[id]())),ui,{scene,busy,play,send:message=>session()?.mode(message)??false})
      for(const run of early.splice(0))run(hub)
    }).catch(error=>{telemetry?.fault('games',error)})
  }
  return ui.rally=new RallyPlay(ui,{send:(kind,act)=>session()?.rally(kind,act)??false,busy,dismissFireworks:()=>fireworks?.dismiss()??false,checkpoints:checkpointField(scene,world,compile)})
}
