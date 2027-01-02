import type {ModeId} from '../modes/list.ts'
import {playerStore} from '../playerSave.ts'
import {tr} from '../i18n.ts'
import {firstPlacesEntry} from '../firstPlaces.ts'
import {telemetry} from '../telemetry.ts'
import {icon} from '../controlIcons.ts'
import {dayMoney,kyivDay} from '../daily/calendar.ts'
import {dailyDesk,dailyStyle,type DailyJob} from '../daily/desk.ts'
import {campaign,missions} from './missions.ts'
import {courses,races,time} from './race.ts'
import {Progress,before,starsOf,storageKey} from './progress.ts'
import {gameHud} from './hud.ts'
import {style} from './style.ts'
import {shiftSteps} from './shiftSteps.ts'
import {shelves,shopping,shopStyle} from './shop.ts'
import {esc,money} from './text.ts'
import {left,rememberEarned} from '../pastimes/wallet.ts'
import {teleported} from './drive.ts'
import type {Game,Kind,Mission,Result,Run,Stage} from './types.ts'

export type Job=Mission|DailyJob|{id:'taxi'|'turbo';kind:'taxi';level:0;title:string}|{id:'five-a-side'|'five-online'|`${ModeId}-online`;kind:'match';level:0;title:string}|{id:'shift-free';kind:'free';level:0;title:string}
// An open-ended shift: its best takings lie with the stars of the tasks, where the wallet counts them.
const freeShift={id:'shift-free',kind:'free',level:0,title:tr('Вільна зміна')} as const satisfies Job
const turbo:Job={id:'turbo',kind:'taxi',level:0,title:tr('Турбо Таксі')}
const taxi:Job={id:'taxi',kind:'taxi',level:0,title:tr('Таксі')}
const cabList='<div class="cabList"><button class="taxiStart"><b>'+tr('Таксі')+'</b><span>'+tr('3 поїздки · чайові　›')+'</span></button><button class="turboStart"><b>'+tr('Турбо Таксі')+'</b><span>'+tr('90 с · серії ×5　›')+'</span></button></div>'

// Each game loads on its first start. The single-file build inlines them.
const load:{[k in Kind]:()=>Promise<{game:Game}>}={
  race:()=>import('./raceRun.ts'),delivery:()=>import('./deliveryRun.ts'),valet:()=>import('./valetRun.ts'),
  crane:()=>import('./craneRun.ts'),kiosk:()=>import('./kioskRun.ts'),chase:()=>import('./chaseRun.ts'),
  shift:()=>import('./shiftRun.ts'),search:()=>import('./searchRun.ts')
}
// This task opens the free shift.
const opener='shift-1'
const cup={season:tr('Міські перегони'),title:tr('Кубок Запоріжжя'),lead:tr('Дві траси, три суперники. Фінішуйте на подіумі, щоб відкрити фінал.'),done:tr('Кубок ваш! Побийте власні рекорди на кожній трасі.')}
const stars=(n:number)=>'<span class="stars" role="img" aria-label="'+n+' '+tr('з 3 зірок')+'">'+'★'.repeat(n)+'<i>'+'★'.repeat(3-n)+'</i></span>'

function outline(level:number){
  const {path}=courses[level]
  const xs=path.map(p=>p[0]),zs=path.map(p=>p[1])
  const x=Math.min(...xs),z=Math.min(...zs)
  const scale=40/Math.max(Math.max(...xs)-x,Math.max(...zs)-z)
  const points=path.map(([a,b])=>[(a-x)*scale+4,(b-z)*scale+4])
  const [cx,cy]=points[0]
  return '<svg class="track" aria-hidden="true" viewBox="0 0 48 48"><polyline points="'+points.join(' ')+'"/><circle cx="'+cx+'" cy="'+cy+'" r="3" fill="currentColor"/></svg>'
}

const rings='<svg class="track" aria-hidden="true" viewBox="0 0 48 48"><path d="M38 24a14 14 0 1 1-6-11.500M33 27a10 10 0 1 1-3-10.500"/></svg>'

export function createDesk(stage:Stage,create?:(route?:string)=>void){
  const progress=new Progress(missions,()=>playerStore)
  const racing=new Progress(races,()=>playerStore,'zp-racing')
  const shiftBest=()=>progress.best(freeShift.id)?.pay??0
  const series=(m:Mission)=>m.kind==='race'?racing:progress
  if(typeof window!=='undefined')window.addEventListener('zp-progress-restored',()=>{progress.reload();racing.reload()})
  const sheet=document.createElement('style')
  sheet.textContent=style+shopStyle+dailyStyle
  document.head.append(sheet)
  const dlg=document.createElement('dialog')
  dlg.id='gameDesk';dlg.setAttribute('aria-labelledby','gameDeskTitle')
  stage.root.append(dlg)
  let run:{mission:Job;game:Game;play:Run;hud:ReturnType<typeof gameHud>}|undefined
  let finished=false,priorSport=stage.player.sport,priorNatural=stage.player.natural
  let back=()=>dlg.close(),starting=false,x=0,z=0,paid=0,day=0

  const page=(o:{eyebrow:string;title:string;lead?:string;body:string;foot:[string,()=>void][];back:()=>void;focus?:string})=>{
    dlg.innerHTML='<header><div><p class="eyebrow">'+esc(o.eyebrow)+'</p><h2 id="gameDeskTitle">'+esc(o.title)+'</h2>'+(o.lead?'<p>'+esc(o.lead)+'</p>':'')+
      '</div><button type="button" class="close" aria-label="'+tr('Закрити')+'">'+icon('close')+'</button></header><div class="body">'+o.body+'</div>'+(o.foot.length?'<footer></footer>':'')
    back=o.back
    dlg.querySelector<HTMLButtonElement>('.close')!.onclick=()=>dlg.close()
    o.foot.forEach(([text,go],i)=>{
      const b=document.createElement('button')
      b.type='button';b.textContent=text;b.onclick=go
      if(!i)b.className='main'
      dlg.querySelector('footer')!.append(b)
    })
    if(!dlg.open){stage.hold(true);dlg.showModal()}
    ;(dlg.querySelector<HTMLElement>(o.focus??'footer .main')??dlg.querySelector<HTMLElement>('.close'))?.focus()
  }
  const rules=(goals:readonly string[],met?:readonly boolean[])=>'<ul class="rules">'+goals.map((g,i)=>
    '<li'+(met&&!met[i]?' class="off"':'')+'><span aria-hidden="true">★</span><span>'+esc(g)+(met?'<span hidden> '+(met[i]?tr('виконано'):tr('не виконано'))+'</span>':'')+'</span></li>').join('')+'</ul>'

  const daily=dailyDesk({progress,page,touch:stage.touch,mission:id=>void brief(missions.find(m=>m.id===id)!,true),start:(job,game)=>start(job,game),
    paid(amount){if(!progress.saved)remember(progress);paid+=amount;if(amount)payoutToast()},close:()=>dlg.close(),list:()=>list()})
  // `who` narrows the list to the tasks of one person met in the street.
  function list(who?:string,circuit=false){
    const tasks=circuit?races:missions,book=circuit?racing:progress,story=circuit?cup:campaign
    const sum=tasks.reduce((s,m)=>s+m.pay,0)
    const city=!who&&!circuit?stage.rally?.():undefined,matches=!who&&!circuit?stage.modes?.()??[]:[]
    const places=!who&&!circuit?firstPlacesEntry():undefined
    const van=!circuit&&(!who||who===missions.find(m=>m.id===opener)!.who)&&progress.stars(opener)>0
    if(van)shiftSteps.shown()
    const shown=who?tasks.filter(m=>m.who===who):tasks
    const next=who?shown.find(m=>!book.stars(m.id)&&book.unlocked(m.id)):book.next
    page({eyebrow:story.season,title:who??story.title,lead:who?undefined:book.complete?story.done:story.lead,back:circuit?()=>list():()=>dlg.close(),focus:!who&&!circuit?'.daily':next?'.next':'li button',
      foot:circuit?[[tr('До завдань'),()=>list()]]:who?[[tr('Усі завдання'),()=>list()]]:[[tr('Цікаві місця'),()=>{dlg.close();stage.finds()}]],
      body:(!who&&!circuit?daily.entry()+(matches.length?daily.evening():''):'')+(places?'<button class="lapStart firstPlaces">'+icon('homeScreen')+'<span><b>'+places.title+'</b><small>'+places.note+'</small></span>›</button>':'')+(create&&!who&&!circuit?'<div class="cup workshop"><b>'+tr('Ігри спільноти')+'</b><button class="workshopOpen">'+tr('Грати')+'</button><button class="workshopMake">+ '+tr('Створити гру')+'</button></div>':'')+
        (!who?'<button class="lapStart">'+outline(1)+'<span><b>'+tr('Коло на час')+'</b><small>'+tr('Квартал Миру · 790 м · особистий рекорд')+'</small></span>'+(stage.touch?'›':'<kbd>Shift + J</kbd>')+'</button>':'')+
        (!who&&!circuit?'<button class="lapStart meetStart">'+rings+'<span><b>'+tr('Ніч на Райдузі')+'</b><small>'+tr('Каскад «Райдуга» · дрифт')+'</small></span>›</button>':'')+
        (!who&&!circuit?cabList+matches.map(m=>'<button class="cup matchStart"><b>'+m.title+'</b><span>'+m.note+'</span></button>').join('')+(city?'<button class="cup rallyStart"><b>'+city.title+'</b><span>'+city.note+'</span></button>':'')+'<button class="cup circuit"><b>'+tr('Кубок Запоріжжя')+'</b><span>'+tr('Перегони ·')+' '+racing.total+' / 9 ★　›</span></button>':'')+
        (van?'<button class="cup freeStart"><b>'+freeShift.title+'</b><span>'+(shiftBest()?tr('Найкраща зміна · ')+money(shiftBest()):tr('Маршрутка №93 без кінця'))+'　›</span></button>':'')+
        '<div class="jar"><b>'+money(book.money)+'</b><i style="--fill:'+Math.round(book.money/sum*100)+'%"></i><small>'+tr('з')+' '+money(sum)+' · '+book.total+tr(' з ')+tasks.length*3+' ★</small></div>'+
        (book.saved?'':'<p class="help">'+tr('Браузер не зберігає дані цієї сторінки. Успіхи зникнуть, коли її закриєте.')+'</p>')+
        (!who&&!circuit?'<button class="lapStart shopOpen"><span><b>'+tr('Крамниця')+'</b><small>'+tr('Колеса, вудка · у гаманці ')+money(left())+'</small></span></button>':'')+
        '<ol>'+shown.map(m=>{
          const open=book.unlocked(m.id),best=book.best(m.id),n=best?.stars??0,done=n>0,record=best?.seconds
          const cls=m===next?' class="next"':done?' class="done"':''
          const detail=open?m.place+(record?tr(' · Рекорд ')+time(record):'')+(done?tr(' · Виконано · ')+money(best!.pay):tr(' · до ')+money(m.pay)):
            tr('Спершу «')+tasks.find(o=>o.id===before(m.id))!.title.replace('«','„').replace('»','“')+tr('»')
          return '<li><button type="button" data-id="'+m.id+'"'+(open?'':' aria-disabled="true"')+cls+'>'+(circuit?outline(m.level):'<span class="no"'+(done?' aria-hidden="true"':'')+'>'+(done?'✓':tasks.indexOf(m)+1)+'</span>')+'<span><b>'+esc(m.title)+'</b><small>'+
            esc(detail)+'</small></span>'+(open?stars(n):'')+'</button></li>'
        }).join('')+'</ol>'})
    const today=dlg.querySelector<HTMLButtonElement>('.daily')
    if(today)today.onclick=()=>daily.open()
    const eve=dlg.querySelector<HTMLButtonElement>('.eve')
    if(eve)eve.onclick=()=>daily.toggleEvening()
    const find=dlg.querySelector<HTMLButtonElement>('.firstPlaces')
    if(find)find.onclick=()=>{dlg.close();places!.use()}
    const workshop=dlg.querySelector<HTMLButtonElement>('.workshopOpen')
    if(workshop&&create){
      telemetry?.used('gold','shown')
      telemetry?.used('gold','menu')
      workshop.onclick=()=>{dlg.close();create('demo')}
      const make=dlg.querySelector<HTMLButtonElement>('.workshopMake')!
      make.onclick=()=>{telemetry?.used('gold','menu-create');dlg.close();create('new')}
    }
    const stall=dlg.querySelector<HTMLButtonElement>('.shopOpen')
    if(stall)stall.onclick=()=>shop()
    const lap=dlg.querySelector<HTMLButtonElement>('.lapStart:not(.firstPlaces)')
    if(lap)lap.onclick=()=>void trialStart()
    const night=dlg.querySelector<HTMLButtonElement>('.meetStart')
    if(night)night.onclick=()=>void meetStart()
    cabButtons()
    const banner=dlg.querySelector<HTMLButtonElement>('.circuit')
    if(banner)banner.onclick=()=>list(undefined,true)
    const wheel=dlg.querySelector<HTMLButtonElement>('.freeStart')
    if(wheel)wheel.onclick=()=>void freeBrief()
    const call=dlg.querySelector<HTMLButtonElement>('.rallyStart')
    if(call)call.onclick=()=>{dlg.close();city!.use()}
    dlg.querySelectorAll<HTMLButtonElement>('.matchStart').forEach((b,i)=>{b.onclick=()=>{dlg.close();matches[i].use()}})
    for(const b of dlg.querySelectorAll<HTMLButtonElement>('li button[data-id]'))b.onclick=()=>{
      if(b.getAttribute('aria-disabled')!=='true')void brief(tasks.find(m=>m.id===b.dataset.id)!)
    }
  }
  function cabButtons(){
    const cab=dlg.querySelector<HTMLButtonElement>('.taxiStart')
    if(cab)cab.onclick=()=>void taxiBrief(cab)
    const fast=dlg.querySelector<HTMLButtonElement>('.turboStart')
    if(fast)fast.onclick=()=>void taxiBrief(fast,turbo)
  }
  /** Both taxis leave from one street. */
  function cabs(){
    page({eyebrow:tr('Міська служба'),title:tr('Таксі й Турбо Таксі'),body:cabList,back:()=>dlg.close(),focus:'.taxiStart',foot:[[tr('Усі завдання'),()=>list()]]})
    cabButtons()
  }
  function shop(ware?:string){
    page({eyebrow:campaign.season,title:tr('Крамниця'),lead:tr('Заробіток із завдань можна витратити. На мрію про море це не впливає.'),back:()=>list(),foot:[[tr('До завдань'),()=>list()]],
      body:shelves(),focus:ware?'[data-ware="'+ware+'"]:enabled':undefined})
    shopping(dlg,shop)
  }
  function menuFor(m:Job){return ()=>list(undefined,m.kind==='race')}
  async function brief(m:Mission,met=false){
    let game:Game
    try{({game}=await load[m.kind]())}catch(error){telemetry?.fault('games',error);stage.toast(tr('Не вдалося завантажити гру. Перевірте з’єднання'));return}// Offline before the first visit. The list stays open.
    if(!met&&!dlg.open)return
    const best=series(m).best(m.id)
    page({eyebrow:m.place,title:m.title,back:met?()=>dlg.close():menuFor(m),
      body:'<div class="talk"><span class="who">'+esc(m.who)+'</span>'+m.intro.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>'+(daily.wanted(m.id)?daily.strip():'')+rules(game.goals(m.level))+
        '<p class="help">'+esc(game.help(stage.touch,m.level))+tr(' Заробіток до ')+money(m.pay)+(best?.stars?tr(', найкращий результат ')+best.stars+tr(' ★ і ')+money(best.pay):'')+'.</p>',
      foot:[[tr('Почати'),()=>start(m,game)],[met?tr('Усі завдання'):tr('До списку'),menuFor(m)]]})
  }
  async function taxiBrief(button:HTMLButtonElement,job:Job=taxi){
    try{
      const arcade=job.id==='turbo'
      const {game,best}=arcade?await import('./turboRun.ts'):await import('./taxiRun.ts')
      if(!dlg.open||!button.isConnected)return
      const record=best()
      page({eyebrow:arcade?tr('Аркада · 90 с'):tr('Міська служба'),title:job.title,back:menuFor(job),
        lead:record?tr('Найкраща зміна · ')+money(record):arcade?tr('Необмежена кількість поїздок · бонус за кожну висадку'):tr('Перша зміна · три пасажири без обмеження часу'),
        body:rules(game.goals(0))+'<p class="help">'+esc(game.help(stage.touch,0))+'</p>',
        foot:[[tr('Почати зміну'),()=>start(job,game)],[tr('До списку'),menuFor(job)]]})
    }catch(error){telemetry?.fault('games',error);stage.toast(tr('Не вдалося завантажити гру. Перевірте з’єднання'))}
  }
  async function freeBrief(){
    let game:Game
    try{({game}=await import('./freeShiftRun.ts'))}catch(error){telemetry?.fault('games',error);stage.toast(tr('Не вдалося завантажити гру. Перевірте з’єднання'));return}// Offline before the first visit. The list stays open.
    if(!dlg.open)return
    page({eyebrow:tr('Площа Запорізька ⇄ Сталеварів'),title:freeShift.title,back:menuFor(freeShift),
      lead:shiftBest()?tr('Найкраща зміна · ')+money(shiftBest()):tr('Туди й назад по проспекту, доки не набридне вам або пасажирам'),
      body:rules(game.goals(0))+'<p class="help">'+esc(game.help(stage.touch,0))+'</p>',
      foot:[[tr('Почати зміну'),()=>start(freeShift,game)],[tr('До списку'),menuFor(freeShift)]]})
  }
  // `from` says where the player found the game: the list, the roadside or a link.
  async function trialStart(from='menu'){
    if(run||starting)return
    telemetry?.used('myru','from-'+from)
    const {trial,game}=await import('./trialRun.ts')
    if(!run)start(trial,game)
  }
  async function meetStart(from='menu'){
    if(run||starting)return
    if(stage.drifting?.())return stage.toast(tr('Спершу завершіть змагання з дрифту'))
    telemetry?.used('raduga','from-'+from)
    const {meet,game}=await import('./rainbowMeetRun.ts')
    if(!run)start(meet,game)
  }
  function restart(){
    if(!run?.play.restart)return
    finished=false
    // Counted like every other job: a finished run has already been reported.
    report(run.mission.id,'restart');report(run.mission.id,'start')
    run.play.restart()
    // A run may end on foot, and the restart puts the player back in the car.
    stage.seated()
    ;({x,z}=stage.player)
    if(dlg.open)dlg.close()
  }
  function leaveTrial(){
    if(run)report(run.mission.id,'quit')
    stop()
    dlg.close()
  }
  function trialPage(result?:Result){
    if(!run)return
    finished=!!result
    const info=result?'<dl class="sum">'+result.rows.map(([a,b])=>'<div><dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd></div>').join('')+'</dl>':''
    const card=run.play.card?.(result)??{eyebrow:campaign.title,title:run.mission.title},{again}=run.play
    page({...card,
      body:(card.goals?rules(card.goals,result?.met):'')+info+(card.vote?'<p class="vote"><span>'+tr('Сподобався матч?')+'</span><button type="button" data-good="1">👍<span hidden>'+tr('Так')+'</span></button><button type="button">👎<span hidden>'+tr('Ні')+'</span></button></p>':'')+(result&&run.mission.kind==='match'?daily.tomorrow():'')+'<p class="help">'+esc(run.game.help(stage.touch,1))+'</p>',
      back:finished?leaveTrial:()=>dlg.close(),
      foot:[...(!finished?[[tr('Продовжити'),()=>dlg.close()] as [string,()=>void]]:[]),...(!again?[[tr('З початку'),restart] as [string,()=>void]]:finished?[[tr('Ще раз'),()=>{leaveTrial();again()}] as [string,()=>void]]:[]),[card.leave??tr('Вільна їзда'),leaveTrial]]})
    if(result?.sectors)dlg.querySelector('.sum')!.after(result.sectors)
    if(card.vote)voting(card.vote)
  }
  function voting(vote:(good:boolean)=>void){
    const line=dlg.querySelector<HTMLElement>('.vote')!
    for(const b of line.querySelectorAll('button'))b.onclick=()=>{vote(!!b.dataset.good);line.textContent=tr('Дякуємо!')}
  }
  const report=(id:string,outcome:Parameters<NonNullable<typeof telemetry>['mission']>[1],n=0)=>telemetry?.mission(id,outcome,performance.now(),n)
  function start(m:Job,game:Game){
    if(starting)return
    starting=true
    paid=0;day=kyivDay()
    if(run)report(run.mission.id,'restart')
    stop()
    try{
      priorSport=stage.player.sport;priorNatural=stage.player.natural
      stage.player.sport=m.kind==='race'||m.kind==='taxi'
      // Goals and rivals were set against the older, grippier car.
      stage.player.natural=false
      const play=game.create(stage,m.level)
      run={mission:m,game,play,hud:gameHud(stage.root,play,game.help(stage.touch,m.level),stage.touch,pause,play.restart?restart:undefined,play.end?endShift:undefined)}
      document.body.classList.add('gaming');document.body.classList.toggle('operating',play.captures)
      stage.operate(play.captures)
      ;({x,z}=stage.player)
      report(m.id,'start')
      if(m.kind==='free')shiftSteps.start()
    }finally{starting=false}
    dlg.close()
    // Until the next frame the focus stays on the closed dialog's button,
    // which would swallow the first key.
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
  }
  function stop(){
    if(!run)return
    const {play,hud}=run
    run=undefined
    hud.dispose();play.dispose()
    stage.player.sport=priorSport;stage.player.natural=priorNatural;finished=false
    document.body.classList.remove('gaming','operating')
    stage.operate(false)
  }
  function endShift(){
    if(!run?.play.end)return
    const {mission,game,play}=run,result=play.end!()
    stop();finish(mission,game,result)
  }
  function pause(){
    if(!run)return
    const {mission:m,game}=run
    run.hud.release()
    if(run.play.restart||run.play.again)return trialPage()
    page({eyebrow:m.kind==='taxi'||m.kind==='free'?tr('Зміна на паузі'):m.kind==='race'?cup.title:campaign.title,title:m.title,back:()=>dlg.close(),body:rules(game.goals(m.level))+'<p class="help">'+esc(game.help(stage.touch,m.level))+'</p>',
      foot:run.play.end?[[tr('Продовжити'),()=>dlg.close()],[tr('Завершити зміну'),endShift]]:[[tr('Продовжити'),()=>dlg.close()],[tr('Почати знову'),()=>start(m,game)],[tr('Завершити'),()=>{report(m.id,'quit');stop();menuFor(m)()}]]})
  }
  const payoutToast=()=>stage.toast('+₴'+paid+' · '+tr('У гаманці')+' '+money(left()))
  const remember=(book:Progress)=>book===racing?rememberEarned('zp-racing',book.money):rememberEarned(storageKey,book.money+shiftBest()+dayMoney(progress.results))
  // A repeated shift pays what it made above the best one, like every other task.
  function bank(takings:number):[string,string][]{
    const before=shiftBest(),{added,best}=progress.bank(freeShift.id,takings)
    if(!progress.saved)remember(progress)
    paid=added
    return [[takings>before?tr('Новий рекорд'):tr('Найкраща зміна'),money(best)],[tr('Заробіток'),added?'+₴'+added:takings?tr('Уже отримано'):money(0)],[tr('У гаманці'),money(left())]]
  }
  function finish(m:Job,game:Game,result:Result){
    if(m.kind==='daily'){
      report(m.id,'done',3)
      daily.finished(m,daily.complete(day))
      return
    }
    if(m.kind==='taxi'||m.kind==='match'||m.kind==='free'){
      if(m.kind!=='free')report(m.id,'done')
      else{
        report(m.id,({finish:'done',walkout:'failed',quit:'quit'} as const)[shiftSteps.end(result)])
        result.rows.push(...bank(result.takings??0))
        if(paid)payoutToast()
      }
      page({eyebrow:m.title,title:result.walkout?tr('Пасажири вийшли'):tr('Зміну завершено'),back:menuFor(m),
        body:'<dl class="sum">'+result.rows.map(([a,b])=>'<div><dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd></div>').join('')+'</dl>',
        foot:[[tr('Нова зміна'),()=>start(m,game)],[tr('До списку'),menuFor(m)],[tr('Вільна їзда'),()=>dlg.close()]]})
      return
    }
    const book=series(m),best=book.best(m.id)?.seconds
    const wasDone=book.complete,n=starsOf(result),gain=book.record(m,result),next=book.after(m.id)
    if(!book.saved)remember(book)
    const balance=left()
    if(gain.added>0){
      paid=gain.added
      payoutToast()
    }
    if(result.seconds)result.rows.push([!best||result.seconds<best?tr('Новий рекорд'):tr('Рекорд'),time(book.best(m.id)!.seconds!)])
    report(m.id,n?'done':'failed',n)
    if(n&&m.id===opener)shiftSteps.shown()
    const today=n>0&&daily.wanted(m.id)
    if(today)daily.complete(day)
    const again:[string,()=>void]=[tr('Ще раз'),()=>start(m,game)],lists:[string,()=>void]=[tr('До списку'),menuFor(m)]
    const finale=book.complete&&!wasDone
    const summary:[string,string][]=[...result.rows,...n?[
      [tr('Заробіток'),gain.added?'+₴'+gain.added:tr('Уже отримано')] as [string,string],
      [tr('У гаманці'),money(balance)] as [string,string]
    ]:[]]
    page({eyebrow:m.title,title:finale?(book===racing?tr('Кубок ваш!'):tr('Їдемо на море!')):n===3?tr('Бездоганно!'):n?tr('Готово!'):tr('Не цього разу'),back:menuFor(m),
      body:'<div class="big stars" role="img" aria-label="'+n+' '+tr('з 3 зірок')+'">'+[0,1,2].map(i=>i<n?'<span class="on" style="--i:'+i+'">★</span>':'<i>★</i>').join('')+'</div>'+
        '<div class="talk"><span class="who">'+esc(m.who)+'</span><p>'+esc(n?m.win:m.lose)+'</p>'+(finale?'<p>'+esc(book===racing?cup.done:campaign.done)+'</p>':'')+'</div>'+rules(game.goals(m.level),result.met)+
        '<dl class="sum">'+summary.map(([a,b])=>'<div><dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd></div>').join('')+'</dl>'+(today?daily.strip()+daily.tomorrow():''),
      foot:n&&m.id===opener?[[freeShift.title,()=>void freeBrief()],...next?[[tr('Далі'),()=>void brief(next)] as [string,()=>void]]:[],again,lists]:n&&next?[[tr('Далі'),()=>void brief(next)],again,lists]:n?[lists,again]:[again,lists]})
  }
  // Escape, pad B and the back gesture step out one page at a time.
  dlg.oncancel=e=>{e.preventDefault();back()}
  dlg.onclick=e=>{if(e.target===dlg)dlg.close()}
  // The city's own shortcuts must not fire behind the dialog.
  dlg.addEventListener('keydown',e=>{
    if(e.code==='Backspace'&&run?.play.restart){
      e.preventDefault();e.stopPropagation()
      if(!e.repeat)restart()
      return
    }
    if(e.code==='ArrowDown'||e.code==='ArrowUp'){
      const all=[...dlg.querySelectorAll<HTMLElement>('.body button,footer button')],at=all.indexOf(document.activeElement as HTMLElement)
      all[(at+(e.code==='ArrowDown'?1:-1)+all.length)%all.length]?.focus()
      e.preventDefault()
    }
    e.stopPropagation()
  })
  dlg.onclose=()=>{
    if(finished)stop()
    if(!run)stage.restoreWeather()
    stage.hold(false)
    // The balance is read again: the player may have been to the shop meanwhile.
    if(!run&&paid){payoutToast();paid=0}
  }
  return {
    get running(){return !!run},
    get captures(){return !!run?.play.captures},
    // For qa: the campaign and the running game.
    get play(){return run},
    progress,restart,daily,
    /** What the button on the spot opens, see spots.ts. */
    quick:{lap:trialStart,meet:meetStart,cabs,cup:()=>list(undefined,true),daily:()=>daily.open('road')},
    get trial(){return !!run?.play.restart},
    begin({job,game}:{job:Job;game:Game}){if(!run)start(job,game)},
    open(){if(run)pause();else list()},
    // Someone in the street has a word. A single task goes straight to its card.
    meet(who:string,host=false){
      const open=missions.filter(m=>m.who===who&&!progress.stars(m.id)&&progress.unlocked(m.id))
      if(host)list()
      else if(open.length===1)void brief(open[0],true)
      else list(who)
    },
    frame(dt:number,input:{x:number;y:number;lift:number;act:boolean},elapsed=dt){
      if(!run||finished)return
      const {mission,game,play,hud}=run,p=stage.player
      // A jump from the map or the address search is a way out of the job.
      if(teleported(x,z,p.x,p.z)){
        report(mission.id,'interrupted')
        // An open-ended shift is paid up to here.
        const made=play.end?.()
        stop();stage.restoreWeather()
        if(made){shiftSteps.end(made,true);if(made.takings)bank(made.takings)}
        if(paid)payoutToast();else stage.toast(tr('Завдання перервано'))
        paid=0
        return
      }
      x=p.x;z=p.z
      input.lift=Math.max(-1,Math.min(1,input.lift+hud.lift()))
      if(hud.act())input.act=true
      const result=play.frame(play.restart||play.again?elapsed:dt,input)
      // The game may put the car back at the start itself. That is no jump.
      ;({x,z}=p)
      hud.frame(dt)
      if(result&&(play.restart||play.again)){
        const n=starsOf(result)
        report(mission.id,n?'done':'failed',n)
        daily.settle(run.mission.id,result)
        trialPage(result)
        return
      }
      if(result){stop();finish(mission,game,result)}
    },
    look(camera:import('three').PerspectiveCamera,dt:number){run?.play.look?.(camera,dt)}
  }
}
