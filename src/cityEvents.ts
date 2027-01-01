import type {Object3D,Scene} from 'three'
import type {Controls} from './control.ts'
import type {World} from './geography.ts'
import type {multiplayer} from './multiplayer.ts'
import type {FireworkPlay} from './newYear/fireworkPlay.ts'
import {checkpointField} from './rally/checkpointField.ts'
import {RallyPlay} from './rally/rally.ts'

/** Connects the events the relay runs for a whole city to the interface.
 * Call it before the session starts: the first welcome already carries a running event. */
export function cityEvents(ui:Controls,scene:Scene,world:World,compile:(group:Object3D)=>Promise<unknown>,links:{
  fireworks?:FireworkPlay
  session:()=>ReturnType<typeof multiplayer>
  // Another game has the player.
  busy:()=>boolean
}){
  const {fireworks,session,busy}=links
  ui.onFireworksClock=now=>fireworks?.sync(now)
  ui.onFireworks=(event,mine,tabs)=>fireworks?.offer(event,mine,tabs)
  ui.onFireworksWait=until=>fireworks?.wait(until)
  return ui.rally=new RallyPlay(ui,{send:(kind,act)=>session()?.rally(kind,act)??false,busy,dismissFireworks:()=>fireworks?.dismiss()??false,checkpoints:checkpointField(scene,world,compile)})
}
