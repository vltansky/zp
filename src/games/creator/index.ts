import {icon} from '../../controlIcons.ts'
import {withTerms} from '../../termsGate.ts'
import {tr} from '../../i18n.ts'
import {distance} from '../../planar.ts'
import {telemetry} from '../../telemetry.ts'
import type {Point} from '../../types.ts'
import {route,length} from '../route.ts'
import type {Stage} from '../types.ts'
import {cityPlan,colors} from './map.ts'
import {blank,complete,pins,valid,type Design,type Pin,type Side} from './gold.ts'
import {play} from './drive.ts'
import {api,type Game} from './catalog.ts'
import {sample,title} from './routes.ts'
import {modeButton,heading,screens,steps,type Screen} from './steps.ts'
import {fresh,isTrack,validTrack,maxStops,type Track} from './course.ts'
import {driveTrack} from './trackRun.ts'
import {buildCourse,maxDistance} from './planTrack.ts'
import {raceSteps,trackHeading,trackPanel,type RaceStep} from './trackPanel.ts'
import {style} from './style.ts'

const teams=['cops','robbers'] as const
const names={cops:tr('База поліції'),robbers:tr('База грабіжників'),gold:tr('Золото')}
const roles={cops:tr('Поліція'),robbers:tr('Грабіжники')}

const tabs={new:tr('Нові заїзди'),popular:tr('Популярні'),official:tr('Офіційні'),mine:tr('Мої заїзди')}
const instructions=tr('Заберіть золото й поверніться на свою базу. Удар по авто із золотом передає його супернику.')
const mark=(name:string)=>telemetry?.used('gold',name)
const raceMark=(name:string)=>telemetry?.used('race-maker',name)
const raceKey='zp-track-draft'
const saveKey='zp-gold-draft'

const stats=(g:Game)=>tr('Гравці')+' '+g.players+'　♥ '+g.likes+'　'+tr('Повтори')+' '+(g.runs-g.players)
export function creator(stage:Stage){
  const city=stage.world.city,dlg=document.createElement('dialog')
  dlg.id='goldCreator'
  dlg.innerHTML='<header><button id="back" aria-label="'+tr('Назад')+'">‹</button><strong class="progress"></strong><strong class="normal">'+tr('Поліція та грабіжники')+'</strong><button id="games">'+tr('Ігри спільноти')+'</button><button id="make">'+tr('Створити гру')+'</button><button id="close" aria-label="'+tr('Закрити')+'">'+icon('close')+'</button></header>'+
    '<div class="layout"><div class="plan"><canvas></canvas><div class="zoom"><button id="out">−</button><button id="fit">'+tr('Усі точки')+'</button><button id="in">+</button></div></div><section></section></div><output aria-live="polite"></output>'
  const sheet=document.createElement('style');sheet.textContent=style;document.head.append(sheet)
  stage.root.append(dlg)
  const panel=dlg.querySelector('section')!,output=dlg.querySelector('output')!
  const msg=(s:string)=>{output.textContent=s}
  let draft=blank(),pin:Pin='cops',current:Game|undefined,active:ReturnType<typeof play>
  let view:'sample'|'edit'|'detail'|'list'='sample',tab:keyof typeof tabs='new',games:Game[]=[],admin=false
  // A community finish reloads its detail to enable rating. Keep the prompt through that refresh.
  let afterRound=false
  let previous:Game|undefined
  let step:Screen='new',source:Design|undefined
  let direct=new URLSearchParams(location.search).get('creator')==='race'
  let busy=false,shared=new URLSearchParams(location.search).get('game')
  try{
    const data=JSON.parse(localStorage.getItem(saveKey)||'null')
    if(valid(data,city.bounds))draft=data
  }catch{mark('draft-error')}
  let raceSource:Track|undefined
  let track=fresh(),racing=false,raceStep:RaceStep='new'
  try{
    const data=JSON.parse(localStorage.getItem(raceKey)||'null')
    if(validTrack(data,city.bounds,true))track=data
  }catch{raceMark('draft-error')}
  const design=()=>view==='edit'?draft:current&&!isTrack(current.design)?current.design:sample
  const race=()=>view==='edit'?(racing?track:undefined):isTrack(current?.design)?current.design:undefined
  const drawing=()=>view==='edit'&&racing&&raceStep==='route'
  function saveTrack(){
    msg('');render()
    try{localStorage.setItem(raceKey,JSON.stringify(track))}catch{msg(tr('Не вдалося зберегти'))}
  }
  const paths:{path:Point[],color:string}[]=[]
  const editable=(k:Pin)=>!racing&&view==='edit'&&(step==='bases'&&k!=='gold'||step==='gold'&&k==='gold')
  const map=cityPlan(dlg.querySelector('canvas')!,city,design,()=>paths,editable,(p,k)=>{
    if(busy)return
    if(drawing()){
      if(!Number.isFinite(p[0]))return msg(tr('Оберіть дорогу'))
      const stops=track.stops.slice()
      if(typeof k==='number')stops[k]=p
      else if(stops.length<maxStops)stops.push(p)
      else return msg(tr('На трасі може бути до 12 точок'))
      const next={...track,stops}
      if(!validTrack(next,city.bounds,true))return msg(tr('Залиште між точками 55 м'))
      track=next;raceMark('place');saveTrack();return
    }
    k??=pin
    if(typeof k==='number'||!editable(k))return
    if(!valid({...draft,points:{[k]:p}},city.bounds))return msg(tr('Оберіть дорогу'))
    if(pins.some(j=>j!==k&&draft.points[j]&&distance(p,draft.points[j]!)<55))return msg(tr('Залиште між точками 55 м'))
    draft.points[k]=p
    pin=step==='bases'?(!draft.points.cops?'cops':!draft.points.robbers?'robbers':k):'gold'
    mark('place');changed()
  },()=>race()?.stops,drawing)
  function changed(){
    msg('');render()
    try{localStorage.setItem(saveKey,JSON.stringify(draft))}catch{msg(tr('Не вдалося зберегти'))}
  }
  function render(){
    dlg.dataset.view=view
    const wizard=view==='edit'||view==='detail'&&step==='published'
    const trackView=race()
    const screen=trackView?raceStep:step
    dlg.dataset.step=wizard?screen:''
    dlg.querySelector('.normal')!.textContent=trackView?tr('Перегони'):view==='list'?tr('Ігри спільноти'):tr('Поліція та грабіжники')
    dlg.querySelector('.progress')!.innerHTML=wizard?trackView?trackHeading(raceStep):heading(step):''
    dlg.classList.toggle('afterRound',afterRound)
    if(view==='list'){
      const shown=games.filter(g=>tab==='new'||(tab==='popular'?g.eligible:tab==='official'?g.official:g.mine))
      if(tab==='popular')shown.sort((a,b)=>b.likes-a.likes)
      panel.innerHTML='<nav><button id="demo">'+tr('Зіграти з ботом')+'</button>'+Object.entries(tabs).map(([key,t])=>'<button data-tab="'+key+'" class="'+(key===tab?'on':'')+'">'+t+'</button>').join('')+'</nav>'+
        '<p>'+tr('Популярні заїзди мають від 3 гравців і вподобайки щонайменше від двох третин із них. Автор не враховується.')+'</p><div class="cards">'+
        (shown.map(g=>'<button data-game="'+g.id+'"><small>'+(g.official?tabs.official:tr('Автор №')+g.author)+'</small><h2>'+title(g)+'</h2>'+stats(g)+'</button>').join('')||
          '<p>'+tr('Тут ще немає заїздів. Створіть перший!')+'</p>')+'</div>'
      return
    }
    const d=design(),p=d.points
    paths.length=0
    let ready=complete(d)
    const labels=new Map<Side,string>()
    const course=trackView&&buildCourse(stage.world,trackView)
    const meters=course?length(course.path):0
    if(course)paths.push({path:course.path,color:'#c2fb28'})
    if(!trackView)for(const side of teams){
      const start=p[side],target=p.gold
      if(!start||!target)continue
      const out=route(stage.world,start,target),back=route(stage.world,target,start)
      if(!out||!back){ready=false;labels.set(side,tr('Немає проїзного маршруту'));continue}
      paths.push({path:out,color:colors[side]},{path:back,color:colors[side]})
      labels.set(side,Math.round(length(out))+' + '+Math.round(length(back))+tr(' м'))
    }
    if(wizard){
      panel.innerHTML=trackView?trackPanel(raceStep,trackView,meters):steps(step,d,pin,ready,!!source)
      if(step==='new'&&!trackView){
        const remix=isTrack(previous?.design)&&raceSource
        panel.innerHTML='<div class="creatorChoices"><div>'+modeButton('newTrack',tr('Перегони'),tr('Прокласти трасу'))+
          (remix?'<button id="cloneTrack">'+tr('Змінити цей маршрут')+'</button>':'')+
          (track.stops.length?'<button id="resumeTrack">'+tr('Продовжити чернетку')+'</button>':'')+'</div><div>'+panel.innerHTML+'</div></div>'
      }
      map.draw()
      return
    }
    const g=current
    const prompt=afterRound
    panel.innerHTML=(prompt?'<div class="createNext"><button id="remix" class="on">'+tr('Створити власну гру')+'</button></div>':'')+
      '<h2>'+(g?title(g):tr('Битва за золото'))+'</h2>'+
      (g?'<small>'+tr('Автор №')+g.author+' · '+stats(g)+'</small>':'')+
      (trackView?trackPanel('detail',trackView,meters):'<p>'+instructions+'</p>'+
      pins.map((k,i)=>'<button class="pin" disabled><i style="background:'+colors[k]+'">'+(i+1)+'</i>'+names[k]+'<small>'+(k==='gold'?'✓':labels.get(k)||'✓')+'</small></button>').join('')+
      '<p>'+d.seconds+tr(' с')+' · '+tr('Бот')+' '+Math.round(d.speed*3.6)+tr(' км/год')+'</p>')+
      (g&&g.vote!==null&&!g.mine?'<div class="line">'+tr('Оцініть гру')+[1,-1].map(v=>'<button data-vote="'+v+'" class="'+(g.vote===v?'on':'')+'">'+(v===1?tr('Подобається'):tr('Не подобається'))+'</button>').join('')+'</div>':'')+
      (trackView?'':'<b>'+tr('За кого грати?')+'</b>'+
      '<div class="line">'+teams.map(side=>'<button class="team" data-side="'+side+'" '+(!ready?'disabled':'')+'>▶ '+roles[side]+'</button>').join('')+'</div>')+
      (prompt?'':'<button id="remix">'+tr('Створити копію')+'</button>')+(g?' <button id="share">'+tr('Поділитися')+'</button>':'')+
      (g&&admin&&(g.eligible||g.official)?'<button id="official">'+(g.official?tr('Зняти офіційний статус'):tr('Зробити офіційним'))+'</button>':'')+
      (g&&(admin||g.mine&&!g.official)?'<button id="hide">'+tr('Зняти з публікації')+'</button>':'')
    map.draw()
  }
  function show(mode:typeof view,g?:Game){
    if(mode!=='edit')step='new'
    if(mode!=='detail')afterRound=false
    view=mode;current=g;panel.scrollTop=0;msg('');render();map.fit()
  }
  function detail(result:{game:Game,admin:boolean}){
    const g=result.game
    if(isTrack(g.design)?!validTrack(g.design,city.bounds):!valid(g.design,city.bounds)||!complete(g.design))throw Error('invalid')
    if(isTrack(g.design))raceMark('detail')
    admin=result.admin;show('detail',g)
  }
  async function run(task:()=>Promise<void>){
    if(busy)return
    busy=true;dlg.setAttribute('aria-busy','true')
    try{await task()}catch(e){
      const reason=e instanceof Error?e.message:''
      msg(reason==='limit'?tr('До 5 публікацій на добу'):reason==='hidden'?tr('Цей маршрут знято з публікації'):reason==='missing'?tr('Гру не знайдено'):tr('Сервер не відповідає. Повторіть спробу.'))
    }finally{busy=false;dlg.removeAttribute('aria-busy')}
  }
  async function browse(){
    const r=await api('list');admin=r.admin;games=r.games
    mark('browse');show('list')
  }
  async function start(side:Side){
    const d=design()
    if(!complete(d))return
    const mode=current?'community':view==='edit'?'test':'demo'
    const key=current?(await api('start',{id:current.id,side})).key:''
    if(!dlg.open)return
    mark(mode);dlg.close();stage.hold(false)
    active=play(stage,d,side,mode,(r,trace,reason)=>{
      active=undefined;stage.hold(true);dlg.showModal()
      afterRound=mode!=='test'
      if(afterRound){mark('post');panel.scrollTop=0}
      render();map.fit()
      const result=reason??(!r.winner?'':r.winner==='draw'?tr('Нічия'):r.winner===side?tr('Ви перемогли'):tr('Ви програли'))
      msg(result)
      if(key&&r.winner)void run(async()=>{
        const reply=await api('finish',{key,trace})
        if(current){detail(reply);mark('played')}
        msg(result)
      })
    })
    stage.seated()
    if(!active){stage.hold(true);dlg.showModal();msg(tr('Перемістіть старт на вільну дорогу'));mark('blocked')}
  }
  async function startTrack(){
    const t=race(),course=t&&buildCourse(stage.world,t)
    if(!course||length(course.path)>maxDistance)return msg(tr('Немає проїзного маршруту'))
    const key=current?(await api('start',{id:current.id,side:'race'})).key:''
    if(!dlg.open)return
    raceMark(key?'play':'test');dlg.close();stage.hold(false)
    active=driveTrack(stage,course,!!key,(result,trace)=>{
      active=undefined;stage.hold(true);dlg.showModal()
      afterRound=!!key
      if(key)step='new'
      render();map.fit();msg(result)
      if(key&&trace)void run(async()=>{
        detail(await api('finish',{key,trace}));raceMark('finish');msg(result)
      })
    })
  }
  function raceGo(next:RaceStep){
    raceStep=next;racing=next!=='new';step='new'
    raceMark(next);show('edit')
  }
  function go(next:Screen){
    racing=false
    step=next
    if(step==='gold')pin='gold'
    if(step==='bases')pin=draft.points.cops&&!draft.points.robbers?'robbers':'cops'
    mark(next);show('edit')
  }
  function begin(copy:boolean){
    if(Object.keys(draft.points).length&&!confirm(tr('Замінити чернетку?')))return
    draft=copy?structuredClone(source!):blank()
    mark(copy?'remix':'blank');go('bases');changed()
    if(copy)msg(tr('Перемістіть базу або золото на іншу дорогу'))
  }
  // Keep game key bindings from opening the city menu over this modal. Escape stays native.
  dlg.onkeydown=e=>e.stopPropagation()
  dlg.onclose=()=>{if(!dlg.open&&!active)stage.hold(false)}
  dlg.onchange=e=>{
    const el=e.target as HTMLSelectElement
    if(view==='edit'&&racing&&el.dataset.race&&!busy){
      raceMark('settings')
      if(el.dataset.race==='pace')track.pace=Number(el.value)
      else track.rain=el.value==='1'
      saveTrack();return
    }
    if(el.dataset.option&&view==='edit'&&!busy){mark('settings');draft[el.dataset.option as 'seconds'|'speed']=+el.value;changed()}
  }
  dlg.onclick=e=>{
    const b=(e.target as HTMLElement).closest('button')
    if(!b||busy)return
    const {side,pin:k,tab:t,game,vote}=b.dataset
    if(b.id==='publish'){
      const submit=racing?raceMark:mark
      submit('publish-tap')
      withTerms('creator',()=>void run(async()=>{
        const result=await api('publish',{design:racing?track:draft})
        detail(result)
        if(result.existing){submit('duplicate');msg(tr('Цей маршрут уже є в каталозі'));return}
        step='published';raceStep='published';render();map.fit();submit('publish')
      }))
      return
    }
    void run(async()=>{
      if(side)return start(side as Side)
      if(k){pin=k as Pin;render();return}
      if(t){tab=t as keyof typeof tabs;render();return}
      if(game){detail(await api('detail',{id:game}));mark('detail');return}
      const id=current?.id
      if(vote){detail(await api('vote',{id,vote:+vote}));if(race())raceMark('rate');mark(+vote===1?'like':'dislike');return}
      switch(b.id){
        case 'close':dlg.close();return
        case 'fit':return map.fit()
        case 'in':return map.scale(1.3)
        case 'out':return map.scale(.77)
        case 'games':return browse()
        case 'demo':return show('sample')
        case 'driveTrack':return startTrack()
        case 'newTrack':
        case 'cloneTrack':
          if(track.stops.length&&!confirm(tr('Замінити чернетку?')))return
          track=b.id==='cloneTrack'?structuredClone(raceSource!):fresh()
          raceMark(b.id==='cloneTrack'?'remix':'blank');raceGo('route');saveTrack();return
        case 'resumeTrack':return raceGo('route')
        case 'undoStop':track.stops.pop();saveTrack();return
        case 'back':
          if(view==='edit'&&racing)return raceGo(raceSteps[raceSteps.indexOf(raceStep)-1])
          if(step==='published')return show('detail',current)
          if(step==='new')return previous?show('detail',previous):show('sample')
          return go(screens[screens.indexOf(step)-1])
        case 'next':return racing?raceGo(raceSteps[raceSteps.indexOf(raceStep)+1]):go(screens[screens.indexOf(step)+1])
        case 'resumeDraft':return go(complete(draft)?'gold':'bases')
        case 'make':
        case 'remix':
          if(afterRound)mark('post-create')
          previous=current
          raceSource=b.id==='remix'?race():undefined
          source=b.id==='remix'&&!raceSource?design():undefined
          mark('edit');return go('new')
        case 'clear':return begin(false)
        case 'copy':return begin(true)
        case 'playNow':return show('detail',current)
        case 'official':detail(await api('official',{id,on:!current?.official}));mark('official');return
        case 'hide':if(confirm(tr('Зняти з публікації?'))){await api('hide',{id});await browse()}return
        case 'share':{
          const url=new URL(location.pathname,location.origin)
          url.searchParams.set('creator','1');url.searchParams.set('game',id!);url.hash='april'
          try{await navigator.clipboard.writeText(url.href);msg(tr('Посилання скопійовано'))}catch{prompt(tr('Посилання'),url.href)}
          mark('share')
        }
      }
    })
  }
  return {
    open(route?:string){
      if(dlg.open||active)return
      stage.hold(true);dlg.showModal();mark('open')
      afterRound=false
      if(direct&&!shared&&!route){
        direct=false;mark('edit');raceMark('link');raceGo('route');return
      }
      direct=false
      if(route){
        shared=null
        if(route==='new'){
          previous=undefined;source=undefined;raceSource=undefined
          mark('edit');return go('new')
        }
        show('sample')
        if(route!=='demo')void run(async()=>detail(await api('detail',{id:route})))
        return
      }
      render();map.fit()
      if(shared){
        const id=shared;shared=null
        void run(async()=>{detail(await api('detail',{id}));mark('link')})
      }
    },
    get running(){return !!active},get editing(){return dlg.open},frame(dt:number){active?.frame(dt)}
  }
}
