import {tr} from './i18n.ts'
import {idleCity,type Cities} from './cityServers.ts'
import {galas,kyivMidnight} from './newYear/showPlan.ts'

const minute=60_000
const crowded=180,hiddenFor=3*minute,stillFor=10*minute,answerFor=minute
// Somebody who has just written may be waiting for the answer.
const talkFor=5*minute

// Nobody is moved while people gather for the fireworks and watch them.
export const gathering=(now:number)=>now>=kyivMidnight-15*minute&&now<kyivMidnight+30*minute||
  galas.some(g=>now>=g.starts-5*minute&&now<g.starts+g.duration+minute)

// The old server if it has a seat, else the busiest other one with a seat.
export function returnCity({seats,online}:Cities,home:number){
  const free=(n:number)=>(online[n-1]??seats)<seats
  if(free(home))return home
  return online.map((_,i)=>i+1).filter(n=>n!==idleCity&&free(n)).sort((a,b)=>online[b-1]-online[a-1]||a-b)[0]
}

type Game={
  city():number|undefined
  online():number
  // A shared ride must not break up.
  riding():boolean
  // False in solo play and after a refusal: coming back must not join by itself.
  linked():boolean
  key():string|undefined
  place():{x:number;z:number}
  go(city:number,key?:string,quiet?:boolean):void
  cities():Promise<Cities|undefined>
  toast(text:string,ms:number):void
  report?(action:'ask'|'away'|'back'):void
}

// Whoever is not playing gives a seat on a nearly full server to somebody who
// wants to play, and waits on the last server. The first sign of life brings
// them back, under the same guest name while the relay still remembers it.
export function idleSeat(game:Game,page:Pick<Document,'hidden'|'addEventListener'>=document,now:()=>number=Date.now){
  let active=now(),hidden=page.hidden?now():undefined,asked:number|undefined,talked=-Infinity
  let away:{home:number;key?:string}|undefined,asking=false,x=NaN,z=NaN
  // One move per absence. A relay that seats the player elsewhere is not asked again.
  let spent=false
  async function back(){
    if(!away||asking||page.hidden||!game.linked())return
    asking=true
    const from=away,cities=await game.cities()
    asking=false
    // Hidden again, moved by hand, or already back through a reconnect.
    if(away!==from||page.hidden||!game.linked())return
    away=undefined
    const city=cities?returnCity(cities,from.home):from.home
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
    // Runs with the relay heartbeat, in a hidden tab too.
    tick(){
      const at=now(),p=game.place(),city=game.city()
      // A gamepad sends no events, but it moves the player.
      if(!page.hidden&&!Number.isNaN(x)&&Math.hypot(p.x-x,p.z-z)>.5)act()
      x=p.x;z=p.z
      if(away||spent||!city||city===idleCity||game.online()<crowded||game.riding()||at-talked<talkFor||gathering(at)){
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
    talked(){talked=now()},
    // The key to keep after a welcome. Away, it stays the one of the old server,
    // so a reload or a reconnect leads home and not to the waiting server.
    landed(city:number,key?:string){
      if(away?.home===city)away=undefined
      return away?away.key:key
    },
    // The player chose a server or solo play.
    forget(){away=asked=undefined}
  }
}
