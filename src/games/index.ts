import {telemetry} from '../telemetry.ts'
import {icon} from '../controlIcons.ts'
import {campaign,missions} from './missions.ts'
import {Progress,before,starsOf} from './progress.ts'
import {gameHud} from './hud.ts'
import {style} from './style.ts'
import {teleported} from './drive.ts'
import {album,found} from '../album.ts'
import type {Game,Kind,Mission,Result,Run,Stage} from './types.ts'

// Each game loads on its first start. The single-file build inlines them.
const load:{[k in Kind]:()=>Promise<{game:Game}>}={
  delivery:()=>import('./deliveryRun.ts'),valet:()=>import('./valetRun.ts'),
  crane:()=>import('./craneRun.ts'),kiosk:()=>import('./kioskRun.ts'),chase:()=>import('./chaseRun.ts'),
  shift:()=>import('./shiftRun.ts')
}
const sum=missions.reduce((s,m)=>s+m.pay,0)
const money=(n:number)=>String(n).replace(/\B(?=(\d{3})+$)/g,' ')+' грн'
const esc=(s:string)=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';')
const stars=(n:number)=>'<span class="stars" role="img" aria-label="'+n+' з 3 зірок">'+'★'.repeat(n)+'<i>'+'★'.repeat(3-n)+'</i></span>'

export function createDesk(stage:Stage){
  const progress=new Progress(missions,()=>localStorage)
  const sheet=document.createElement('style')
  sheet.textContent=style
  document.head.append(sheet)
  const dlg=document.createElement('dialog')
  dlg.id='gameDesk';dlg.setAttribute('aria-labelledby','gameDeskTitle')
  stage.root.append(dlg)
  let run:{mission:Mission;game:Game;play:Run;hud:ReturnType<typeof gameHud>}|undefined
  let back=()=>dlg.close(),starting=false,x=0,z=0

  const page=(o:{eyebrow:string;title:string;lead?:string;body:string;foot:[string,()=>void][];back:()=>void;focus?:string})=>{
    dlg.innerHTML='<header><div><p class="eyebrow">'+esc(o.eyebrow)+'</p><h2 id="gameDeskTitle">'+esc(o.title)+'</h2>'+(o.lead?'<p>'+esc(o.lead)+'</p>':'')+
      '</div><button type="button" class="close" aria-label="Закрити">'+icon('close')+'</button></header><div class="body">'+o.body+'</div>'+(o.foot.length?'<footer></footer>':'')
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
    '<li'+(met&&!met[i]?' class="off"':'')+'><span aria-hidden="true">★</span><span>'+esc(g)+(met?'<span hidden> '+(met[i]?'виконано':'не виконано')+'</span>':'')+'</span></li>').join('')+'</ul>'

  // `who` narrows the list to the tasks of one person met in the street.
  function list(who?:string){
    const shown=who?missions.filter(m=>m.who===who):missions
    const next=who?shown.find(m=>!progress.stars(m.id)&&progress.unlocked(m.id)):progress.next
    page({eyebrow:campaign.season,title:who??campaign.title,lead:who?undefined:progress.complete?campaign.done:campaign.lead,back:()=>dlg.close(),focus:next?'.next':'li button',
      foot:who?[['Усі завдання',()=>list()]]:[['Фотоальбом · '+found().length+' з '+album.length,finds]],
      body:'<div class="jar"><b>'+money(progress.money)+'</b><i style="--fill:'+Math.round(progress.money/sum*100)+'%"></i><small>з '+money(sum)+' · '+progress.total+' з '+missions.length*3+' ★</small></div>'+
        (progress.saved?'':'<p class="help">Браузер не зберігає дані цієї сторінки. Успіхи зникнуть, коли її закриєте.</p>')+
        '<ol>'+shown.map(m=>{
          const open=progress.unlocked(m.id),n=progress.stars(m.id)
          return '<li><button type="button" data-id="'+m.id+'"'+(open?'':' aria-disabled="true"')+(m===next?' class="next"':'')+'><span class="no">'+(missions.indexOf(m)+1)+'</span><span><b>'+esc(m.title)+'</b><small>'+
            esc(open?m.place:'Спершу «'+missions.find(o=>o.id===before(m.id))!.title.replace('«','„').replace('»','“')+'»')+'</small></span>'+(open?stars(n):'')+'</button></li>'
        }).join('')+'</ol>'})
    for(const b of dlg.querySelectorAll<HTMLButtonElement>('li button'))b.onclick=()=>{
      if(b.getAttribute('aria-disabled')!=='true')void brief(missions.find(m=>m.id===b.dataset.id)!)
    }
  }
  // Ten things to find in the city with the photo mode, see album.ts.
  function finds(){
    const had=found()
    page({eyebrow:campaign.season,title:'Фотоальбом',lead:had.length===album.length?'Усі '+album.length+' знахідок на місці. Гарна вийшла екскурсія.':
      'Знайдіть це в місті, увімкніть фоторежим ('+(stage.touch?'кнопка в меню':'P')+') і наведіть камеру.',back:()=>list(),foot:[['До списку',()=>list()]],
      body:'<ol class="album">'+album.map(f=>{
        const on=had.includes(f.id)
        return '<li><span class="no'+(on?' on':'')+'" aria-hidden="true">'+(on?'★':'?')+'</span><span><b>'+esc(f.title)+'</b><small>'+esc(on?f.note:f.hint)+'</small></span></li>'
      }).join('')+'</ol>'})
  }
  async function brief(m:Mission,met=false){
    let game:Game
    try{({game}=await load[m.kind]())}catch(error){telemetry?.fault('games',error);stage.toast('Не вдалося завантажити гру. Перевірте з’єднання');return}// Offline before the first visit. The list stays open.
    if(!met&&!dlg.open)return
    const best=progress.best(m.id)
    page({eyebrow:m.place,title:m.title,back:met?()=>dlg.close():()=>list(),
      body:'<div class="talk"><span class="who">'+esc(m.who)+'</span>'+m.intro.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>'+rules(game.goals(m.level))+
        '<p class="help">'+esc(game.help(stage.touch,m.level))+' Заробіток до '+money(m.pay)+(best?.stars?', найкращий результат '+best.stars+' ★ і '+money(best.pay):'')+'.</p>',
      foot:[['Почати',()=>start(m,game)],[met?'Усі завдання':'До списку',()=>list()]]})
  }
  const report=(id:string,outcome:Parameters<NonNullable<typeof telemetry>['mission']>[1],n=0)=>telemetry?.mission(id,outcome,performance.now(),n)
  function start(m:Mission,game:Game){
    if(starting)return
    starting=true
    if(run)report(run.mission.id,'restart')
    stop()
    try{
      const play=game.create(stage,m.level)
      run={mission:m,game,play,hud:gameHud(stage.root,play,game.help(stage.touch,m.level),stage.touch,pause)}
      document.body.classList.add('gaming');document.body.classList.toggle('operating',play.captures)
      stage.operate(play.captures)
      ;({x,z}=stage.player)
      report(m.id,'start')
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
    document.body.classList.remove('gaming','operating')
    stage.operate(false)
  }
  function pause(){
    if(!run)return
    const {mission:m,game}=run
    run.hud.release()
    page({eyebrow:campaign.title,title:m.title,back:()=>dlg.close(),body:rules(game.goals(m.level))+'<p class="help">'+esc(game.help(stage.touch,m.level))+'</p>',
      foot:[['Продовжити',()=>dlg.close()],['Почати знову',()=>start(m,game)],['Завершити',()=>{report(m.id,'quit');stop();list()}]]})
  }
  function finish(m:Mission,game:Game,result:Result){
    const wasDone=progress.complete,n=starsOf(result),gain=progress.record(m,result),next=progress.after(m.id)
    report(m.id,n?'done':'failed',n)
    const again:[string,()=>void]=['Ще раз',()=>start(m,game)],lists:[string,()=>void]=['До списку',()=>list()]
    const finale=progress.complete&&!wasDone
    page({eyebrow:m.title,title:finale?'Їдемо на море!':n===3?'Бездоганно!':n?'Готово!':'Не цього разу',back:list,
      body:'<div class="big stars" role="img" aria-label="'+n+' з 3 зірок">'+[0,1,2].map(i=>i<n?'<span class="on" style="--i:'+i+'">★</span>':'<i>★</i>').join('')+'</div>'+
        '<div class="talk"><span class="who">'+esc(m.who)+'</span><p>'+esc(n?m.win:m.lose)+'</p>'+(finale?'<p>'+esc(campaign.done)+'</p>':'')+'</div>'+rules(game.goals(m.level),result.met)+
        '<dl class="sum">'+[...result.rows,...n?[['Заробіток',money(gain.pay)] as [string,string]]:[]].map(([a,b])=>'<div><dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd></div>').join('')+'</dl>',
      foot:n&&next?[['Далі',()=>void brief(next)],again,lists]:n?[lists,again]:[again,lists]})
  }
  // Escape, pad B and the back gesture step out one page at a time.
  dlg.oncancel=e=>{e.preventDefault();back()}
  dlg.onclick=e=>{if(e.target===dlg)dlg.close()}
  // The city's own shortcuts must not fire behind the dialog.
  dlg.addEventListener('keydown',e=>{
    if(e.code==='ArrowDown'||e.code==='ArrowUp'){
      const all=[...dlg.querySelectorAll<HTMLElement>('.body button,footer button')],at=all.indexOf(document.activeElement as HTMLElement)
      all[(at+(e.code==='ArrowDown'?1:-1)+all.length)%all.length]?.focus()
      e.preventDefault()
    }
    e.stopPropagation()
  })
  dlg.onclose=()=>{
    if(!run)stage.restoreWeather()
    stage.hold(false)
  }
  return {
    get running(){return !!run},
    get captures(){return !!run?.play.captures},
    // For qa: the campaign and the running game.
    get play(){return run},
    progress,
    open(){if(run)pause();else list()},
    // Someone in the street has a word. A single task goes straight to its card.
    meet(who:string,host=false){
      const open=missions.filter(m=>m.who===who&&!progress.stars(m.id)&&progress.unlocked(m.id))
      if(host)list()
      else if(open.length===1)void brief(open[0],true)
      else list(who)
    },
    frame(dt:number,input:{x:number;y:number;lift:number;act:boolean}){
      if(!run)return
      const {mission,game,play,hud}=run,p=stage.player
      // A jump from the map or the address search is a way out of the job.
      if(teleported(x,z,p.x,p.z)){
        report(mission.id,'interrupted')
        stop();stage.restoreWeather()
        stage.toast('Завдання перервано')
        return
      }
      x=p.x;z=p.z
      input.lift=Math.max(-1,Math.min(1,input.lift+hud.lift()))
      if(hud.act())input.act=true
      const result=play.frame(dt,input)
      hud.frame(dt)
      if(result){stop();finish(mission,game,result)}
    },
    look(camera:import('three').PerspectiveCamera,dt:number){run?.play.look?.(camera,dt)}
  }
}
