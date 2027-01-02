import type {Controls} from '../control.ts'
import {modeOf,type ModeId} from './list.ts'
import {Lobby,type Links} from './lobby.ts'
import type {PageMode} from './page.ts'
import type {BaseTick,Status} from './wire.ts'

// All modes this page takes part in. The rest of the game talks to this and never
// names one of them.
export class ModeHub{
  private readonly lobbies:Lobby[]
  constructor(modes:readonly PageMode[],ui:Controls,links:Links){this.lobbies=modes.map(mode=>new Lobby(mode,ui,links))}
  of(id:ModeId){return this.lobbies.find(l=>l.mode.id===id)}
  /** Every connection starts here. A relay without a mode says nothing about it. */
  welcome(event:Partial<Record<ModeId,Status>>){for(const l of this.lobbies)l.welcome(event[l.mode.id])}
  gone(reconnecting:boolean){for(const l of this.lobbies)l.gone(reconnecting)}
  receive(event:Status|BaseTick){this.of(modeOf(event.type)!.id)?.receive(event)}
  /** One card at a time, the one that is there already first. */
  frame(paused:boolean,dt:number){
    for(const l of this.lobbies)l.frame(paused,dt,this.lobbies.some(o=>o!==l&&o.shown))
  }
  pressed(e:KeyboardEvent){return this.lobbies.some(l=>l.pressed(e))}
  /** What the action key offers by the arena. Undefined without a relay. What runs there comes first. */
  deed(beside:boolean){
    const live=this.lobbies.find(l=>l.status&&l.status.phase!=='idle')
    return live?live.deed(beside):this.lobbies.map(l=>l.deed(beside)).find(Boolean)
  }
  get offers(){return this.lobbies.flatMap(l=>l.offer(l.status?.taken&&this.of(l.status.taken))??[])}
  /** Names of the modes that the city runs for this page, for the map. */
  get titles(){return this.lobbies.filter(l=>l.status).map(l=>l.mode.words.title())}
}
