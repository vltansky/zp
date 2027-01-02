import type {PerspectiveCamera,Scene} from 'three'
import type {World} from '../geography.ts'
import {crowdSound} from '../fiveaside/crowdSound.ts'
import {fieldLocal} from './field.ts'
import type {Lobby} from './lobby.ts'
import type {Mirror} from './mirror.ts'
import {paintScene} from './scene.ts'
import {matchShow} from './show.ts'

/** Somebody else's match from behind the net. */
export function watch(lobby:Lobby,scene:Scene,world:World){
  const view=paintScene(world),audio=()=>lobby.ui.audio,show=matchShow(view,crowdSound(audio))
  scene.add(view.group)
  return {
    frame(mirror:Mirror,dt:number,camera:PerspectiveCamera){
      const now=performance.now(),s=mirror.sight(now,dt)
      if(!s)return
      const [u,v]=fieldLocal(lobby.ui.player.x,lobby.ui.player.z),due=mirror.due(now)
      show.fire(due.shots,{u,v},audio());show.hear(due.happenings,s,{u,v},audio())
      show.draw(s,dt,camera)
      view.names(s.men,lobby.status?.people??[],name=>lobby.name(name))
    },
    dispose(){show.dispose()}
  }
}
export type Watch=ReturnType<typeof watch>
