import type {Scene} from 'three'
import type {Controls} from './control.ts'
import {winter,switchSeason} from './season.ts'
import {type Rider,code} from './sharedRide.ts'
import {apply,bearing,destination,dinner,distance,nearby,purse,stops,supplies,tasks,trip,waitFor,type Side,type Stop} from './summerTrip.ts'
import {picnic} from './summerScene.ts'

type Pair={peer:string,id:string,phase:'invite'|'waiting'|'together',side:Side}
const packet=/^☀ (Гість \d+|Вкладка [a-f0-9]{8}) ([a-f0-9]{8}) (invite|join|bye|step[0-6]|pass\d{1,8}|ride|swim|tickets|load[13]|unload[13]|left|right|stop|day|sunset|wave)$/u
const navigation={left:'← Ліворуч',right:'Праворуч →',stop:'Зупинись тут'}
const keepsakes=['М’яч','Поїздка','Дніпро','Пікнік','Квитки до моря']
const storage='zp-summer-memories'

// Pairs share small actions on the existing ordered channel. The relay supplies
// the sender, never a nickname. The scrapbook is local and contains no names.
export function summer(ui:Controls,scene:Scene,peers:Map<string,number>,self:()=>string,display:(name:string)=>string,
  position:(name:string)=>Rider|undefined,allowed:(name:string)=>boolean,send:(text:string)=>number){
  const menu=document.querySelector<HTMLDialogElement>('#settings')
  const entry=menu?.querySelector<HTMLButtonElement>('#tab-summer')
  const pane=menu?.querySelector<HTMLElement>('#pane-summer')
  const card=pane?.querySelector<HTMLElement>('#summerCard')??document.createElement('div')
  let game:Pair|undefined,online=false,timeout=0,clock=0,flight=0
  let pending:{id:number,peer:string,done:()=>void}|undefined
  let day=trip(),props:ReturnType<typeof picnic>|undefined
  let memories=0
  let pin:Stop['p']|undefined
  function route(stop?:Stop){
    if(!ui.atlas)return false
    if(!stop){
      if(pin&&ui.atlas.goal===pin)ui.atlas.goal=undefined
      pin=undefined
      return
    }
    if(ui.atlas.timed||ui.atlas.walk||document.body.classList.contains('gaming'))return ui.toast('Спершу завершіть маршрут або завдання')
    pin=[...stop.p]
    ui.atlas.goal=pin
    ui.toast('На карті · '+stop.name)
    return true
  }
  try{memories=Number(localStorage.getItem(storage))&31}catch{/* No storage. */}
  const p=ui.player
  const walking=()=>!p.drive&&!p.ride&&!p.craft?.active&&!p.trip&&!p.swim&&!p.seat
  const onFoot=(b:Rider)=>b.model<0&&!b.hull&&!b.ride
  function remember(){
    const badges=[day.passes>=3,day.ride,day.swim.every(Boolean),dinner(day),day.packed]
    const next=badges.reduce((bits,won,i)=>won?bits|1<<i:bits,memories)
    if(next===memories)return
    memories=next
    try{localStorage.setItem(storage,String(memories|Number(localStorage.getItem(storage))&31))}catch{/* Session only. */}
  }
  function light(evening:boolean){
    const time=document.querySelector<HTMLInputElement>('#time'),weather=document.querySelector<HTMLSelectElement>('#weather')
    if(!time||!weather||ui.photo?.active)return
    time.valueAsNumber=evening?19.75:14
    weather.value='Clear'
    time.dispatchEvent(new Event('input'))
  }
  function action(g:Pair,side:Side,event:string){
    if(g.phase!=='together')return
    if(event==='day'||event==='sunset')light(event==='sunset')
    else if(event==='left'||event==='right'||event==='stop')ui.toast((side===g.side?'Ви':display(g.peer))+' · '+navigation[event])
    else if(event==='wave')ui.toast(side===g.side?'Ви помахали рукою':display(g.peer)+' махає вам 👋')
    else{
      if(!apply(day,side,event,performance.now()))return draw()
      if(event.startsWith('pass'))flight=performance.now()+950
      if(event==='tickets')ui.toast('Два квитки до моря! Подорож у літньому альбомі.',4200)
      else if(side!==g.side&&event.startsWith('step'))ui.toast(display(g.peer)+' · '+supplies(side,day.steps[side]))
      if(pin&&ui.atlas?.goal===pin&&(event==='tickets'||event.startsWith('step')&&side===g.side))route()
      remember()
    }
    draw()
  }
  function signal(g:Pair,event:string){
    if(pending)return
    const id=send('☀ '+g.peer+' '+g.id+' '+event)
    if(!id)return ui.toast('Зачекайте й повторіть')
    pending={id,peer:g.peer,done:()=>{
      if(event==='invite')set(g)
      else if(event==='join')set({...g,phase:'together'})
      else if(event==='bye')reset()
      else action(g,g.side,event)
    }}
    draw()
  }
  function set(next?:Pair){
    clearTimeout(timeout)
    route()
    props?.dispose()
    props=undefined
    pending=undefined
    game=next
    flight=0
    day=trip()
    if(next?.phase==='together'){
      props=picnic(scene,(x,z)=>p.world?.ground(x,z)??0)
    }else if(next)timeout=window.setTimeout(()=>reset('Час запрошення минув'),60000)
    draw()
  }
  function reset(message=''){
    set()
    if(message&&menu?.open)ui.toast(message)
  }
  function invite(peer:string){
    const id=crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8,'0')
    signal({peer,id,phase:'waiting',side:0},'invite')
  }
  function draw(){
    clearInterval(clock)
    const g=game
    const invited=g?.phase==='invite'
    entry?.classList.toggle('invited',invited)
    entry?.setAttribute('aria-label',invited?'Літо з друзями · Запрошення':'Літо з друзями')
    if(entry)entry.dataset.short=invited?'Запрошення':'Друзі'
    card.replaceChildren()
    if(!menu?.open||!pane||pane.hidden)return
    function button(label:string,fn:()=>void){
      const b=document.createElement('button')
      b.textContent=label
      b.disabled=!!pending
      b.onclick=()=>{b.blur();fn()}
      card.append(b)
      return b
    }
    function line(label:string,kind='div'){
      const el=document.createElement(kind)
      el.textContent=label
      card.append(el)
      return el
    }
    if(!online){
      line('Щоб запросити друга, приєднайтеся до спільного міста.')
      return
    }
    if(!g){
      line('Пікнік на Дніпрі','strong')
      line('Заробіть на продукти, приготуйте вечерю й відкладіть на море. Або просто покидайте м’яч.')
      if(winter)button('Перейти в літо ↗',()=>switchSeason('summer',{x:p.x,z:p.z,yaw:p.yaw})).title='Гра перезавантажиться'
      const names=[...peers.keys()].filter(name=>name!==self()&&allowed(name))
      line(names.length?'Запросити друга':'Чекаємо на друзів у місті…','small')
      for(const name of names)button(display(name),()=>invite(name))
      if(memories)line('У вашому альбомі · '+keepsakes.filter((_,i)=>memories&1<<i).join(' · '),'small')
      return
    }
    if(g.phase!=='together'){
      line(display(g.peer),'strong')
      if(g.phase==='invite'){
        line('На пікнік удвох? Разом можна змінювати час доби й погоду.')
        button('Ходімо!',()=>signal(g,'join'))
      }else line('Чекаємо на відповідь…')
      button(g.phase==='invite'?'Відхилити':'Скасувати',()=>signal(g,'bye'))
      return
    }
    const side=g.side,other=side?0:1,n=day.steps[side],stop=destination(n)
    const done=dinner(day)
    const station=ui.player.world?.city?.places.find(place=>place.id==='station')
    const target:Stop=done&&station?{p:station.p,name:station.name,r:45}:stop
    const ticketOffice=()=>{
      const b=position(g.peer)
      return !!station&&!!b&&distance(p,target.p)<=target.r&&distance(b,target.p)<=target.r
    }
    const now=()=>performance.now()
    const bothHere=()=>{
      const b=position(g.peer)
      return !!b&&distance(b,stops.sand.p)<=stops.sand.r
    }
    function reason(){
      const wait=waitFor(day,side,now())
      if(wait)return wait
      if(distance(p,stop.p)>stop.r)return 'Наблизьтеся до місця'
      if(!walking())return 'Підійдіть пішки'
      if(n===6&&!bothHere())return 'Зберіться біля пледа'
      return ''
    }
    const canPass=()=>{
      const b=position(g.peer)
      return !!b&&walking()&&onFoot(b)&&nearby(p,b)<=24&&now()>=flight
    }
    const riding=()=>{
      const b=position(g.peer)
      return ui.rides?.driver===g.peer||!!(p.drive&&b?.ride&&b.ride.code===code(self()))
    }
    const car=()=>{
      const b=position(g.peer)
      return !!b&&riding()&&(p.drive||b.model>=0)
    }
    function heading(){
      return day.packed?'Два квитки до моря':target.name+' · '+bearing(p,target)
    }
    line(display(g.peer)+'  ·  Разом '+purse(day)+' ₴','small')
    const title=line(heading(),'strong')
    if(day.trunk)line(day.trunk===1?'У багажнику · два ящики':'У багажнику · мангал і продукти')
    else line('Ви · '+supplies(side,n)+'\nДруг · '+supplies(other,day.steps[other]))
    const tip=line('','small')
    const step=n<7?button(tasks[side][n],()=>{if(!reason())signal(g,'step'+n)}):undefined
    const tickets=done&&!day.packed?button('Два квитки до моря · 40 ₴',()=>{if(ticketOffice())signal(g,'tickets')}):undefined
    if(!day.packed)button('Маршрут',()=>{if(route(target))menu.close()})
    if(day.packed)line('✓ Запоріжжя I   →   Море   ·   2 місця','strong')
    if(done&&day.packed)line('Квитки в альбомі. Залишайтеся на пляжі або вирушайте у місто.')
    const pass=side===day.passes%2?button('Передати м’яч',()=>{if(canPass())signal(g,'pass'+day.passes)}):undefined
    const ball=line('','small')
    const bonus=button('Поїздка разом',()=>{if(riding())signal(g,'ride')})
    const load=button('Скласти в багажник',()=>{if(car()&&p.drive)signal(g,'load'+n)})
    const unload=button('Розвантажити',()=>{if(walking()&&distance(p,stop.p)<=stop.r)signal(g,'unload'+day.trunk)})
    const directions=(Object.keys(navigation) as (keyof typeof navigation)[]).map(turn=>button(navigation[turn],()=>{if(riding())signal(g,turn)}))
    const swim=button('Скупатися',()=>{if(p.swim?.floating)signal(g,'swim')})
    button('👋 Привіт',()=>signal(g,'wave'))
    if(side===0){
      button('Сонячний день',()=>signal(g,'day'))
      button('Захід сонця',()=>signal(g,'sunset'))
    }
    line('Спогади · '+[day.passes>=3,day.ride,day.swim.every(Boolean),done,day.packed].map((v,i)=>(v?'✓ ':'○ ')+keepsakes[i]).join('  '),'small')
    button('Завершити прогулянку',()=>signal(g,'bye'))
    const update=()=>{
      const text=(el:HTMLElement,value:string)=>{if(el.textContent!==value)el.textContent=value}
      text(title,heading())
      const why=reason()
      text(tip,done?day.packed?'Літній альбом збережено':ticketOffice()?'Обидва на вокзалі':'Після вечері їдьте вдвох на вокзал':why||'Усе готово')
      if(tickets)tickets.disabled=!!pending||!ticketOffice()
      load.hidden=!!day.trunk||!(n===1||n===3)||day.steps[other]!==n||!car()||!p.drive
      unload.hidden=!day.trunk
      unload.disabled=!!pending||!walking()||distance(p,stop.p)>stop.r
      for(const b of directions)b.hidden=ui.rides?.driver!==g.peer
      if(step)step.disabled=!!pending||!!why
      if(pass)pass.disabled=!!pending||!canPass()
      text(ball,'Паси · '+day.passes+'   '+(now()<flight?'М’яч у повітрі':!pass?'М’яч у друга':!canPass()?'Станьте пішки в межах 24 м':'М’яч у вас'))
      bonus.hidden=day.ride||!riding()
      swim.hidden=day.swim[side]||!p.swim?.floating
    }
    update();clock=window.setInterval(update,350)
  }
  if(menu&&pane){
    const visibility=new MutationObserver(draw)
    visibility.observe(menu,{attributes:true,attributeFilter:['open']})
    visibility.observe(pane,{attributes:true,attributeFilter:['hidden']})
  }
  return {
    status(enabled:boolean){
      online=enabled
      if(!online||game&&!peers.has(game.peer)||pending&&!peers.has(pending.peer))reset(game?'Прогулянку завершено':'')
      else draw()
    },
    receipt(id:number,ok:boolean){
      if(pending?.id!==id)return
      const {done}=pending
      pending=undefined
      if(ok)done()
      else{draw();ui.toast('Зачекайте кілька секунд і повторіть')}
    },
    frame(now:number){
      if(!game||!props)return
      const b=position(game.peer)
      if(b)props.frame(day,game.side,p,b,walking(),onFoot(b),now)
    },
    receive(peer:string,text:string){
      const match=packet.exec(text)
      if(!match)return false
      const [,to,id,event]=match
      if(to!==self()||peer===self()||!online)return true
      if(event==='invite'&&allowed(peer)&&!pending&&!game){
        set({peer,id,phase:'invite',side:1})
      }else if(game&&game.peer===peer&&game.id===id){
        if(event==='bye')reset('Друг завершив прогулянку')
        else if(game.phase==='waiting'&&event==='join')set({...game,phase:'together'})
        else action(game,game.side?0:1,event)
      }
      return true
    }
  }
}
