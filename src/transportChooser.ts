import type {colourRow} from './colourRow.ts'
import type {Controls} from './control.ts'
import {icon} from './controlIcons.ts'
import {placeName,tr} from './i18n.ts'
import type {Atlas} from './map.ts'
import type {Player} from './motion.ts'
import {boardable} from './passenger.ts'
import {driveRoute,routeChoices} from './routeChoice.ts'
import {tours} from './rides.ts'
import {telemetry} from './telemetry.ts'
import type {Traffic} from './traffic.ts'
import {nearestTramStop} from './tramDrive.ts'
import {activeTransport,chooserKey,shortcut,transports} from './transport.ts'
import type {Place} from './types.ts'
import {locked,vipNote,watchVip} from './vipCars.ts'
const el=(id:string)=>document.getElementById(id)!
type City={player:Player;flow:Traffic;atlas:Atlas;arrival:Place;jump:(p:Place)=>void}
// Puts the player at the wheel of a line's vehicle, wherever it is now.
type Route=ReturnType<typeof routeChoices>[number][number]
function takeRoute(ui:Controls,{player,atlas,arrival,jump}:City,fleet:Parameters<typeof driveRoute>[1],route:Route){
  const {x,z,u,v}=route.vehicle
  jump({...arrival,id:'transit',p:[x,z],target:[x+u,z+v]})
  driveRoute(player,fleet,route)
  ui.mode();ui.release();atlas.goal=undefined
}
// The transport picked in the start lobby.
export function startRide(ui:Controls,city:City):Controls['startRide']{
  const {player,flow,arrival,jump}=city
  return async ride=>{
    const there=(x:number,z:number,u=0,v=-1)=>jump({...arrival,id:'transit',p:[x,z],target:[x+u,z+v]})
    if(ride==='foot'){
      if(player.drive&&!player.toggle())return false
      ui.mode()
      return true
    }
    if(ride==='stork'||ride==='heli'||ride==='boat'){
      if(!ui.vessels)await ui.prepareFlight()
      return ui.vessels!.begin(ride,there)
    }
    const fleet=ui.routeFleet?.()
    if(!fleet)return false
    const away=({vehicle}:{vehicle:{x:number;z:number}})=>Math.hypot(vehicle.x-player.x,vehicle.z-player.z)
    const route=routeChoices(flow,fleet,player)[tours.indexOf(ride)].sort((a,b)=>away(a)-away(b))[0]
    if(!route)return false
    takeRoute(ui,city,fleet,route)
    return true
  }
}
type Garage={models:string[];colour:ReturnType<typeof colourRow>;takeCar:(index:number)=>void;toCar:()=>void;capture:()=>void}
export function transportChooser(ui:Controls,city:City,{models,colour,takeCar,toCar,capture}:Garage){
  const {player,flow,atlas}=city
  // V chooser. The world keeps running behind it; held keys are
  // released so the car coasts, and the cards take the pointer.
  const list=transports(models),chooser=el('chooser'),cards=chooser.querySelector('.cards')!
  const shortcuts=list.map(shortcut)
  // Colours follow the cards on one path of the arrow keys.
  const swatches=colour.buttons(chooser)
  const card=(i:number)=>(cards.children[i]??swatches[i-cards.children.length]) as HTMLButtonElement
  const shut=(i:number)=>list[i].model!==undefined&&locked(list[i].model)
  const reach=()=>[...list.map((_,i)=>!shut(i)),...colour.available()?swatches.map(b=>!b.hidden):[]]
  let focus=0,enabled:boolean[]=[]
  list.forEach((t,i)=>{
    const b=document.createElement('button')
    b.innerHTML='<kbd>'+shortcuts[i]+'</kbd>'+icon(t.icon)+'<b></b><small></small>'
    b.querySelector('b')!.textContent=t.name;b.querySelector('small')!.textContent=t.note
    b.onfocus=()=>{focus=i}
    b.onpointerenter=()=>{if(!b.disabled)b.focus()}
    b.onclick=()=>pick(i)
    cards.append(b)
  })
  const garage=Array.from(cards.children)
  swatches.forEach((b,i)=>{
    b.addEventListener('focus',()=>{focus=list.length+i})
    b.addEventListener('click',()=>chooser.classList.add('painting'))
  })
  let submenu=false
  const restore=()=>{
    if(!submenu)return
    cards.classList.remove('routes')
    cards.replaceChildren(...garage);submenu=false
    enabled=reach()
    card(list.findIndex(t=>t.kind==='bus')).focus()
  }
  const hide=()=>{chooser.hidden=true;restore();ui.last=0;if(!ui.paused)capture()}
  const lock=()=>{
    enabled=reach()
    list.forEach((t,i)=>{card(i).disabled=!enabled[i];card(i).querySelector('small')!.textContent=shut(i)?vipNote():t.note})
  }
  watchVip(()=>{if(!chooser.hidden&&!submenu)lock()})
  const open=()=>{
    if(ui.paused||ui.photo.active)return
    if(player.clubAction){ui.toast(player.room?tr('Спершу вийдіть надвір'):player.inClub?tr('Спершу вийдіть з ігротеки'):tr('Спустіться сходами до алеї'));return}
    if(player.trip||player.ride||player.craft?.active){ui.toast(tr('Спершу вийдіть: F'));return}
    if(document.pointerLockElement)document.exitPointerLock()
    ui.release();document.body.classList.remove('clean')
    const active=activeTransport(list,player)
    colour.show();chooser.classList.remove('painting')
    lock()
    list.forEach((_,i)=>card(i).setAttribute('aria-current',String(i===active)))
    chooser.hidden=false;card(active).focus()
    telemetry?.used('open','chooser')
  }
  // The river and the air are built after the first streets.
  const wing=()=>{if(ui.vessels)ui.vessels.wing();else ui.toast(tr('Ще мить: місто завантажується'))}
  const nearest=()=>{
    hide()
    if(ui.traffic&&boardable(player,flow.cars)||player.nearbyTram?.()){el('ride').click();return}
    // From anywhere else: the closest tram stop, where a tram will come.
    const stop=nearestTramStop(player)
    if(!stop)return
    if(stop.away>12)atlas.goal=stop.p
    if(ui.traffic)ui.orderTram?.(...stop.p)
    ui.toast(tr('Трамвайна зупинка «')+placeName(stop.name)+(ui.traffic?tr('». Трамвай уже їде туди'):'»'),4200)
  }
  type Option={name:string;note?:string;action:()=>void}
  const routeMenu=(options:Option[],back:()=>void)=>{
    submenu=true
    cards.classList.add('routes')
    cards.replaceChildren()
    options.push({name:tr('Повернутися'),action:back})
    enabled=options.map(()=>true)
    options.forEach(({name,note,action},i)=>{
      const b=document.createElement('button')
      b.innerHTML=(i<10?'<kbd>'+((i+1)%10)+'</kbd>':'')+'<b></b><small></small>'
      b.querySelector('b')!.textContent=name
      b.querySelector('small')!.textContent=note??''
      b.onfocus=()=>{focus=i}
      b.onclick=action
      cards.append(b)
    })
    cards.scrollTop=0;card(0).focus()
  }
  const routes=()=>{
    const fleet=ui.traffic&&ui.routeFleet?.()
    if(!fleet){nearest();return}
    const groups=routeChoices(flow,fleet,player)
    const names=[tr('Трамваї'),tr('Тролейбуси'),tr('Автобуси'),tr('Маршрутки')]
    const categories=()=>{
      const options:Option[]=groups.flatMap((group,i)=>group.length?[{name:names[i],note:tr('За кермо'),action:()=>{
        routeMenu(group.map(route=>({name:'№ '+route.ref,note:route.model,action:()=>{
          hide()
          takeRoute(ui,city,fleet,route)
        }})),categories)
      }}]:[])
      options.push({name:tr('Поруч'),note:tr('Посадка або виклик трамвая'),action:nearest})
      routeMenu(options,restore)
    }
    categories()
  }
  const pick=(i:number)=>{
    const t=list[i]
    if(t.kind==='bus'){telemetry?.used('chooser','bus');routes();return}
    hide()
    if(i===activeTransport(list,player))return
    if(player.swim&&t.model!==undefined){ui.toast(tr('Спершу вийдіть на берег'));return}
    // Garage slots are shared with the model select. Localized labels fail the telemetry allowlist.
    if(t.model===undefined)telemetry?.used('chooser',t.kind)
    if(t.kind==='foot'){el('mode').click();return}
    if(t.kind==='stork'){wing();return}
    if(t.kind==='boat'||t.kind==='heli'){if(ui.vessels)ui.vessels[t.kind==='heli'?'summon':'guide']();else ui.toast(tr('Ще мить: місто завантажується'));return}
    // Every model shares one collision footprint, so a swap on the road
    // keeps position, heading and speed. From foot, F finds a free lane.
    if(!player.drive)toCar()
    if(player.drive){
      takeCar(t.model!)
      telemetry?.used('chooser','car-'+t.model)
      ui.toast(t.name)
    }
  }
  const press=(code:string)=>{
    if(code==='KeyC'&&!submenu){colour.next();chooser.classList.add('painting');return}
    const c=chooserKey(code,focus,enabled,submenu?undefined:shortcuts)
    if(c?.focus!==undefined){
      if(c.focus<cards.children.length)chooser.classList.remove('painting')
      card(c.focus).focus()
    }
    if(c?.pick!==undefined)card(c.pick).click()
    else if(c?.close)hide()
  }
  chooser.onclick=e=>{if(e.target===chooser)hide()}
  return {open,press,wing,get hidden(){return chooser.hidden}}
}
