import type {Scene} from 'three'
import {arenaLocal} from '../matchday/guide.ts'
import type {Pastimes} from '../pastimes/index.ts'
import {crowdSound} from '../modes/crowdSound.ts'
import type {Lobby} from '../modes/lobby.ts'
import type {Watch} from '../modes/page.ts'
import type {Mirror} from './mirror.ts'
import {fiveScene} from './scene.ts'
import {matchShow} from './show.ts'

/** Somebody else's match from the stands or the touchline. */
export function watch(lobby:Lobby<Mirror>,scene:Scene,pastimes:Pastimes):Watch<Mirror>{
  const view=fiveScene(),audio=()=>lobby.ui.audio,show=matchShow(view,crowdSound(audio))
  scene.add(view.group)
  pastimes.close('arena')
  return {
    frame(mirror:Mirror,dt:number){
      const s=mirror.sight(performance.now(),dt)
      if(!s)return
      const [u,v]=arenaLocal(lobby.ui.player.x,lobby.ui.player.z)
      show.draw(s,dt);show.hear(mirror.happenings(),s,{u,v},audio());show.roar(mirror.cheers())
      view.names(s.men,lobby.status?.people??[],name=>lobby.name(name))
    },
    roar:(n:number)=>show.roar(n),
    dispose(){show.dispose();pastimes.close()}
  }
}
