import {tr} from './i18n.ts'
import type {Controls} from './control.ts'
import {telemetry} from './telemetry.ts'
import type {createCraft,CraftKind} from './craft.ts'
import type {Boats} from './boats.ts'
import {craftSound} from './craftSound.ts'
import {hulls} from './boatRoutes.ts'
import {sound} from './radio.ts'
import {clamp,distance} from './planar.ts'
import {vipOpen} from './vipCars.ts'

// Player-facing side of the boat and the helicopter: prompts, the speed and
// height readout, help for the current device and sound. Controls calls it
// through ui.vessels; the simulation itself lives in craft.ts.
type Craft=ReturnType<typeof createCraft>
const names:Record<CraftKind,string>={boat:tr('Моторний човен'),heli:tr('Гелікоптер'),stork:tr('Лелека')}
const el=(id:string)=>document.getElementById(id)!
const keys=(...list:[string,string][])=>list.map(([k,what])=>'<kbd>'+k+'</kbd> '+what).join(' ')

export function craftPlay(ui:Controls,craft:Craft,fleet:Boats){
  const p=ui.player
  const panel=document.createElement('div')
  panel.id='craftHud';panel.hidden=true
  panel.innerHTML='<div><b id="craftSpeed">0</b><small>'+tr('км/год')+'</small></div><div id="craftHeight"><b id="craftAltitude">0</b><small>'+tr('м над землею')+'</small></div><p id="craftNote" role="status"></p><p id="craftKeys"></p>'
  el('ui').append(panel)
  let sounds:ReturnType<typeof craftSound>|undefined,note='',shown='',since=0,chatter=0,perched=false
  function leave(){
    if(craft.active==='stork'){
      const high=p.y
      if(craft.leave(p)==='air')ui.toast(tr('Сідаємо. Щоб летіти далі, керуйте або натисніть «Вище»'),3200)
      else{ui.release();ui.toast(p.roof?tr('Ви на даху. Знову злетіти — V, «Лелека»'):high-p.y>2.5?tr('Ви знову людина, вже внизу на землі'):tr('Ви знову людина'))}
      ui.mode()
      return true
    }
    const flew=craft.active==='heli',refused=craft.leave(p)
    ui.toast(refused==='speed'?tr('Спершу зупиніть човен'):refused==='shore'?tr('Підійдіть до причалу або вільного берега'):
      refused==='air'?tr('Спершу посадіть гелікоптер'):flew?p.roof?tr('Ви на даху. Гелікоптер чекає поруч'):tr('Ви вийшли з гелікоптера'):p.swim?tr('Ви у воді. Човен чекає поруч'):tr('Ви вийшли на берег'))
    if(!refused)ui.release()
    ui.mode()
    return true
  }
  // One button boards, the same one steps off.
  function use(){
    if(ui.paused)return false
    if(craft.active)return leave()
    const offer=craft.nearby(p)
    if(!offer||!craft.board(offer,p))return false
    telemetry?.used('ride',offer.kind)
    if(offer.kind==='heli'&&vipOpen())telemetry?.used('vip-fly','heli')
    ui.atlas.goal=undefined
    ui.release();ui.mode()
    if(offer.kind==='heli')ui.toast(tr('Гвинт розкручується. Зачекайте кілька секунд'),3200)
    return true
  }
  // Into a stork from anywhere under the sky, and back.
  function wing(){
    if(ui.paused)return
    if(craft.active==='stork'){leave();return}
    ui.rides?.leave(true)
    if(craft.active){ui.toast(tr('Спершу вийдіть: F'));return}
    if(p.trip||p.inClub||p.passage||p.belowStreet||document.body.classList.contains('gaming')){
      ui.toast(document.body.classList.contains('gaming')?tr('Спершу завершіть завдання'):tr('Вийдіть надвір, щоб злетіти'));return
    }
    if(p.drive)p.toggle()
    p.stand()
    if(!craft.takeWing(p))return
    telemetry?.used('ride','stork')
    if(vipOpen())telemetry?.used('vip-fly','stork')
    if(ui.atlas.timed)ui.atlas.goal=undefined
    ui.release();ui.mode()
    ui.toast(ui.touch?tr('Джойстик — поворот. Кнопки праворуч — вище й піке'):tr('A D — поворот, Пробіл — вище, Q — піке'),4200)
  }
  function call(){
    if(craft.active!=='stork')return false
    if(craft.stork.landed)craft.stork.chatter()
    return true
  }
  // Picked in the chooser from afar: point the map at the closest one.
  function guide(){
    if(craft.nearby(p)?.kind==='boat'){use();return}
    const near=craft.markers().filter(m=>m.kind==='boat').sort((a,b)=>distance([a.x,a.z],[p.x,p.z])-distance([b.x,b.z],[p.x,p.z]))[0]
    if(!near)return
    ui.atlas.goal=[near.x,near.z]
    ui.toast(tr('Найближчий човен позначено на мапі'),3200)
  }
  // The helicopter card: a free one comes to stand beside the player.
  function summon(){
    if(craft.nearby(p)?.kind==='heli'){use();return}
    if(document.body.classList.contains('gaming')){ui.toast(tr('Спершу завершіть завдання'));return}
    if(p.trip||p.inClub||p.passage||p.belowStreet){ui.toast(tr('Вийдіть надвір, щоб викликати гелікоптер'));return}
    if(p.drive&&Math.abs(p.speed)>2){ui.toast(tr('Спершу зупиніться'));return}
    const to=craft.call(p,ui.others?.()??[])
    if(to==='taken'){ui.toast(tr('Усі гелікоптери зараз зайняті іншими гравцями'),3200);return}
    if(to==='nowhere'){ui.toast(tr('Тут гелікоптеру немає де стати. Підійдіть до двору, площі чи ширшої вулиці'),4200);return}
    if(!to.here)telemetry?.used('ride','call-heli')
    const turn=Math.atan2(to.x-p.x,p.z-to.z)-p.yaw-p.view,ahead=Math.cos(turn)
    ui.toast((to.here?tr('Гелікоптер уже поруч: '):tr('Гелікоптер стоїть '))+(ahead>.7?tr('попереду'):ahead<-.7?tr('позаду'):Math.sin(turn)>0?tr('праворуч'):tr('ліворуч'))+', '+Math.round(to.away)+tr(' м'),3600)
  }
  // Already at the controls when the city opens, for a start picked in the lobby.
  function begin(kind:CraftKind,travel:(x:number,z:number)=>void){
    if(p.drive)p.toggle()
    p.stand()
    if(kind==='stork'){
      if(!craft.takeWing(p))return false
    }else{
      let index:number|undefined
      if(kind==='heli'){
        const to=craft.call(p,ui.others?.()??[])
        if(typeof to==='string')return false
        index=craft.markers().find(m=>m.kind==='heli'&&m.x===to.x&&m.z===to.z)?.index
      }else{
        const near=craft.markers().filter(m=>m.kind==='boat').sort((a,b)=>distance([a.x,a.z],[p.x,p.z])-distance([b.x,b.z],[p.x,p.z]))[0]
        if(!near)return false
        travel(near.x,near.z)
        if(p.drive)p.toggle()
        index=near.index
      }
      if(index===undefined||!craft.board({kind,index},p))return false
    }
    ui.atlas.goal=undefined
    telemetry?.used('ride',kind)
    ui.release();ui.mode()
    return true
  }
  function status(){
    const r=craft.readout
    if(craft.led)return tr('Ви пасажир')
    if(r?.kind==='stork'){
      if(r.landed)return ui.touch?tr('«Вище» — злетіти'):tr('Пробіл — злетіти · E — стати людиною')
      if(r.seeking)return tr('Шукаємо місце й сідаємо')
      if(craft.stork.soaring)return tr('Тепле повітря несе вгору. Кружляйте тут')
      if(r.altitude>r.ceiling-60)return tr('Вище лелеки тут не літають')
      return ''
    }
    if(r?.kind!=='heli')return r&&craft.boat.shallow>.35?tr('Мілина'):''
    if(r.landed)return craft.heli.rotor<.94?tr('Розкручування гвинта'):tr('Готовий до зльоту')
    if(r.altitude>r.ceiling-110)return tr('Гранична висота близько')
    return r.above<16?r.open?tr('Можна сідати'):r.seeking?tr('Сідаємо на вільне місце поруч'):tr('Тут не сісти. Тримайте «Нижче», знайдемо місце поруч'):''
  }
  // Runs with the 9 Hz interface refresh.
  function hud(){
    const {active,readout}=craft
    panel.hidden=!active
    if(!readout||!active){shown='';return}
    const seat=active+craft.led
    if(shown!==seat){
      since=performance.now()
      shown=seat
      el('craftHeight').hidden=active==='boat'
      el('craftKeys').innerHTML=craft.led?keys(['E',tr('Вийти')]):active==='boat'?keys(['W S',tr('Газ · назад')],['A D',tr('Кермо')],['E',tr('Вийти')]):active==='stork'?
        keys(['A D',tr('Поворот')],[tr('Пробіл'),tr('Вище')],['Q',tr('Піке')],['W S',tr('Швидше · гальмо')],['E',tr('Сісти')]):
        keys([tr('Пробіл'),tr('Вище')],['Q',tr('Нижче')],['W S',tr('Вперед · назад')],['A D',tr('Поворот')],['E',tr('Вийти')])
    }
    if(active==='stork'&&perched!==craft.stork.landed){perched=craft.stork.landed;ui.mode()}
    // The keys are a reminder, not a permanent panel over the view.
    el('craftKeys').hidden=performance.now()-since>14000
    el('craftSpeed').textContent=String(readout.kmh)
    el('craftAltitude').textContent=String(readout.altitude)
    const next=status()
    if(next!==note)el('craftNote').textContent=note=next
  }
  // The closest vessel within earshot, quieter with distance.
  function passing(){
    let best=170,found:{gain:number;pan:number;pace:number;big:boolean}|undefined
    for(const b of fleet.boats){
      if(!b.shown)continue
      const dx=b.x-p.x,dz=b.z-p.z,d=Math.hypot(dx,dz)
      if(d>=best)continue
      best=d
      const yaw=p.yaw+p.view
      found={gain:(1-d/170)**2*.8,pan:clamp((dx*Math.cos(yaw)+dz*Math.sin(yaw))/Math.max(d,12),-.8,.8),
        pace:Math.min(1,b.speed/9),big:hulls[b.route.kind].length>5}
    }
    for(const c of craft.peers){
      const dx=c.x-p.x,dz=c.z-p.z,d=Math.hypot(dx,dz)
      if(c.kind!=='boat'||d>=best)continue
      best=d
      const yaw=p.yaw+p.view
      found={gain:(1-d/170)**2*.8,pan:clamp((dx*Math.cos(yaw)+dz*Math.sin(yaw))/Math.max(d,12),-.8,.8),
        pace:Math.min(1,Math.abs(c.speed)/9),big:false}
    }
    return found&&{kind:found.big?'vessel' as const:'boat' as const,power:.55,pace:found.pace,gain:found.gain,pan:found.pan}
  }
  function hear(){
    const other=passing(),{boat,heli,stork,active}=craft
    if(!ui.audio||!sounds&&!active&&!other&&!craft.peers.length)return
    sounds??=craftSound(ui.audio)
    // The loudest rotor nearby that this player is not under.
    const rotor={far:0,power:heli.rotor,pace:Math.min(1,Math.abs(heli.speed)/50)}
    const listen=(x:number,y:number,z:number,power:number,speed:number)=>{
      const near=power<=.02?0:Math.max(0,1-Math.hypot(x-p.x,y-p.y,z-p.z)/150)
      if(near>rotor.far){rotor.far=near;rotor.power=power;rotor.pace=Math.min(1,Math.abs(speed)/50)}
    }
    if(active!=='heli'){
      listen(heli.x,p.y,heli.z,heli.rotor,heli.speed)
      for(const c of craft.peers)if(c.kind==='heli')listen(c.x,c.y,c.z,c.power,c.speed)
    }
    const {far}=rotor
    sounds.frame(active==='boat'?{kind:'boat',power:Math.min(1,.12+Math.abs(boat.throttle)*.88),pace:Math.min(1,Math.abs(boat.speed)/11),gain:1,pan:0}:
      active==='stork'?{kind:'stork',power:stork.effort*Math.max(0,-Math.cos(stork.beat)),pace:stork.landed?0:Math.min(1,stork.speed/28),gain:1,pan:0}:
      active==='heli'||far?{kind:'heli',power:rotor.power,pace:rotor.pace,gain:active==='heli'?1:far,pan:0}:undefined,
    other,!ui.paused&&!ui.photo.active&&!sound.muted)
    if(stork.clatter>chatter&&!ui.paused&&!sound.muted)sounds.clatter()
    chatter=stork.clatter
    if(boat.hit>1.2||heli.hit>1.2)ui.toast(active==='heli'?tr('Обережно: перешкода'):tr('Обережно: берег'),1200)
    boat.hit=heli.hit=0
  }
  return {
    use,guide,summon,begin,wing,call,hud,hear,
    get active(){return craft.active},
    get name(){return craft.active?names[craft.active]:''},
    get offer(){
      const kind=craft.nearby(p)?.kind
      return kind&&(kind==='boat'?tr('Сісти в човен'):tr('Сісти в гелікоптер'))
    },
    get presence(){return craft.presence},
    markers:craft.markers
  }
}
