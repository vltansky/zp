import {tr} from './i18n.ts'
import {idleCity,type Cities} from './cityList.ts'
import {galas,kyivMidnight,rehearsalStart} from './newYear/showPlan.ts'

const minute=60_000
const crowded=180,hiddenFor=3*minute,stillFor=10*minute,answerFor=minute
// Shown to others as away, and out of the shared city altogether.
const awayAfter=3*minute,leaveAfter=15*minute
// Somebody who has just written may be waiting for the answer.
const talkFor=5*minute

// Nobody is moved while people gather for the fireworks and watch them.
export const gathering=(now:number)=>now>=kyivMidnight-15*minute&&now<kyivMidnight+30*minute||
  galas.some(g=>now>=g.starts-5*minute&&now<g.starts+g.duration+minute)

// From before the first show until after the last one everybody keeps their place.
export const fireworkNight=(now:number)=>now>=rehearsalStart-15*minute&&now<kyivMidnight+30*minute

// The old server if it has a seat, else the busiest other one with a seat.
export function returnCity({seats,online}:Cities,home:number){
  const free=(n:number)=>(online[n-1]??seats)<seats
  if(free(home))return home
  return online.map((_,i)=>i+1).filter(n=>n!==idleCity&&free(n)).sort((a,b)=>online[b-1]-online[a-1]||a-b)[0]
}

// `still-8`: online and untouched for 8 minutes. `ride-18`: the same in a shared ride on the move.
export type IdleStep='ask'|'away'|'back'|'leave'|'return'|`still-${number}`|`ride-${number}`
const reportEvery=5*minute

type Game={
  city():number|undefined
  online():number
  // A shared ride must not break up.
  riding():boolean
  // Moved by somebody else: a passenger, or a seat on a swing.
  carried():boolean
  // False in solo play and after a refusal: coming back must not join by itself.
  linked():boolean
  key():string|undefined
  place():{x:number;z:number}
  go(city:number|undefined,key?:string,quiet?:boolean):void
  // Out of the shared city until the player presses something.
  leave():void
  cities():Promise<Cities|undefined>
  toast(text:string,ms:number):void
  report?(action:IdleStep):void
}

// Whoever is not playing gives a seat on a nearly full server to somebody who
// wants to play, and waits on the last server. The first sign of life brings
// them back, under the same guest name while the relay still remembers it.
export function idleSeat(game:Game,page:Pick<Document,'hidden'|'addEventListener'>=document,now:()=>number=Date.now){
  let active=now(),hidden=page.hidden?now():undefined,asked:number|undefined,talked=-Infinity
  let away:{home?:number;key?:string}|undefined,asking=false,gone=false,x=NaN,z=NaN,told=-Infinity
  // One move per absence. A relay that seats the player elsewhere is not asked again.
  let spent=false
  async function back(){
    if(!away||gone||asking||page.hidden||!game.linked())return
    asking=true
    const from=away,cities=await game.cities()
    asking=false
    // Hidden again, moved by hand, or already back through a reconnect.
    if(away!==from||page.hidden||!game.linked())return
    away=undefined
    const city=cities&&from.home?returnCity(cities,from.home):from.home
    if(!city||city===game.city())return
    game.report?.('back')
    game.go(city,city===from.home?from.key:undefined)
  }
  function act(){
    active=now()
    spent=false
    if(asked!==undefined){
      asked=undefined
      game.toast(tr('Добре, ви залишаєтесь на цьому сервері.'),2400)
    }
    if(away)void back()
  }
  for(const type of ['keydown','pointerdown','pointermove','wheel','touchstart'] as const)
    page.addEventListener(type,act,{passive:true,capture:true})
  page.addEventListener('visibilitychange',()=>{
    hidden=page.hidden?now():undefined
    if(!page.hidden)act()
  })
  return {
    // Runs with the relay heartbeat, in a hidden tab too. Without a seat in the
    // city it only watches for signs of life.
    tick(seated=true){
      const at=now(),p=game.place(),city=game.city(),moved=!Number.isNaN(x)&&Math.hypot(p.x-x,p.z-z)>.5
      // A gamepad sends no events, but it moves the player.
      if(!page.hidden&&moved&&!game.carried())act()
      // Whoever watches the show stands still.
      if(!page.hidden&&gathering(at))active=at
      x=p.x;z=p.z
      if(!seated||gone)return
      // A parked car is no longer a shared ride.
      if(at-active>=leaveAfter&&!fireworkNight(at)&&!(moved&&game.riding())){
        asked=undefined
        gone=true
        away??={home:city,key:game.key()}
        game.report?.('leave')
        return game.leave()
      }
      // Proof that nobody keeps a seat for longer. Starts anew with each absence.
      if(at-active>=awayAfter&&(told<active||at-told>=reportEvery)){
        told=at
        game.report?.(`${moved&&game.riding()?'ride':'still'}-${Math.floor((at-active)/minute)}`)
      }
      if(away||spent||!city||city===idleCity||game.online()<crowded||game.riding()||at-talked<talkFor||
        gathering(at)||hidden===undefined&&fireworkNight(at)){
        asked=undefined
        return
      }
      if(hidden===undefined){
        if(at-active<stillFor)return
        if(asked===undefined){
          asked=at
          game.report?.('ask')
          return game.toast(tr('Ви ще тут? Торкніться екрана або натисніть клавішу, щоб залишитися на цьому сервері.'),answerFor)
        }
        if(at-asked<answerFor)return
      }else if(at-hidden<hiddenFor)return
      asked=undefined
      spent=true
      away={home:city,key:game.key()}
      game.report?.('away')
      game.go(idleCity,undefined,true)
    },
    get away(){return !!away},
    get gone(){return gone},
    // Nobody has touched the game for a while. Others see it by the name.
    get still(){return gone||now()-active>=awayAfter},
    // The press that ends the absence.
    enter(){
      if(!gone)return
      const from=away
      gone=spent=false
      away=undefined
      active=now()
      game.report?.('return')
      game.go(from?.home,from?.key)
    },
    talked(){talked=now()},
    // The key to keep after a welcome. Away, it stays the one of the old server,
    // so a reload or a reconnect leads home and not to the waiting server.
    landed(city:number,key?:string){
      if(away?.home===city)away=undefined
      return away?away.key:key
    },
    // The player chose a server or solo play.
    forget(){away=asked=undefined;gone=false}
  }
}
