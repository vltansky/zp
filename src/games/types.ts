import type {PerspectiveCamera,Scene} from 'three'
import type {World} from '../geography.ts'
import type {Player} from '../motion.ts'
import type {Motorist,Traffic} from '../traffic.ts'
import type {Person} from '../footTraffic.ts'
import type {Place,Point} from '../types.ts'

// Raw axes from Controls while a game has the controls. `keys` are held codes.
export interface Operator{(input:{f:number;s:number;lift:number;act:boolean;keys:ReadonlySet<string>;look:readonly[number,number]}):void}

export type Kind='race'|'delivery'|'valet'|'crane'|'kiosk'|'chase'|'shift'|'search'

// One frame of input for a game that takes the controls away from the
// player. x is right, y is forward, both -1..1. `act` is true only on the
// frame of the press, so a held key never repeats an action.
export interface Input{x:number;y:number;lift:number;act:boolean
  /** Held key codes, for a game with more actions than one. */
  keys?:ReadonlySet<string>
  /** How far the mouse, a finger or the pad has turned the view since the last frame: right and up, in radians. */
  look?:[number,number]}

// What the city lends to a running game. The host builds it once and every
// game goes through it, so none of them reaches into Controls or main.ts.
export interface Stage{
  player:Player
  world:World
  scene:Scene
  traffic:Traffic
  // Street people a game places and moves itself. It takes them out again.
  cast:Person[]
  camera:PerspectiveCamera
  touch:boolean
  mobile:boolean
  // A game has just put the player behind the wheel: buttons and pedals follow.
  seated:()=>void
  // The system asks for reduced motion: no camera sway, no pulsing marks.
  calm:boolean
  jump:(place:Place)=>void
  toast:(text:string)=>void
  // The city's own sound output, once the player has touched the page.
  audio?:()=>AudioContext|undefined
  // The diary of places found by visiting and by camera, src/discover.
  finds:()=>void
  // The checkpoints the whole shared city can race for, src/rally. Undefined without such a city.
  rally?:()=>{title:string,note:string,use:()=>void}|undefined
  // The sign-ups for games with other people, src/modes.
  modes?:()=>{title:string,note:string,use:()=>void}[]
  // The player is in the city's drift contest on the square of the drift mission.
  drifting?:()=>boolean
  // The dashed line on the minimap and the arrow chip. Nothing clears it.
  guide:(pos:Point,path?:Point[])=>void
  // The first call remembers the player's own hour and weather.
  weather:(hour:number,weather:string)=>void
  restoreWeather:()=>void
  // Switches street traffic on for a game that needs it, then back.
  moving:(on:boolean)=>void
  closedRoads:()=>()=>void
  // Draws this vehicle over the player's own car, or gives the car back.
  wear:(vehicle:Motorist|undefined)=>void
  // Stops the city behind a dialog, or lets it run again.
  hold:(on:boolean)=>void
  // Routes movement keys, the stick and the pad to a game instead of the player.
  operate:(on:boolean)=>void
  root:HTMLElement
}

// A meter without a value is a plain number and draws no bar.
interface Meter{label:string;value?:number;text?:string;low?:boolean}
export interface Hud{
  // Seconds left. Undefined hides the clock.
  left?:number
  line:string
  meters:Meter[]
}
// Three stars, three plain rules. The first one is also the pass mark.
export type Goals=[string,string,string]
export interface Result{
  /** Hryvnias of an open-ended shift, and why it ended if the player did not end it. */
  takings?:number;walkout?:boolean
  sectors?:HTMLElement;seconds?:number;met:[boolean,boolean,boolean];rows:[string,string][]}
export interface TouchKey{id:'up'|'down'|'act';label:string;text:string}

export interface Run{
  // True takes movement, the camera and the action keys from the player.
  readonly captures:boolean
  restart?():void
  /** A match with other people. It goes on behind the pause page and has no start over; afterwards this asks for the next one. */
  again?():void
  /** Ends an open-ended run with what it has earned so far. */
  end?():Result
  // Titles of the pause and result pages of a run that can be restarted.
  card?(result?:Result):{eyebrow:string;title:string;goals?:Goals;
    /** What leaving it is called. */
    leave?:string
    /** Asks for an opinion on the result page. */
    vote?(good:boolean):void}
  readonly keys?:TouchKey[]
  // Extra controls of the game, shown inside the HUD.
  readonly panel?:HTMLElement
  // Returns the outcome once, on the frame the game ends.
  frame(dt:number,input:Input):Result|undefined
  hud():Hud
  look?(camera:PerspectiveCamera,dt:number):void
  // The rules object behind the scene, for the scripted players in qa.
  probe():unknown
  dispose():void
}
export interface Game{goals(level:number):Goals;help(touch:boolean,level:number):string;create(stage:Stage,level:number):Run}

export interface Mission{
  id:string
  kind:Kind
  level:number
  title:string
  who:string
  place:string
  intro:string[]
  win:string
  lose:string
  pay:number
}
