import {admitAdmin,readSession} from './adminGate.ts'
import {addWords,decimal,english,locale,tr} from './i18n.ts'

// The main numbers for admins, at /zp-kpi. Totals come from the zp-kpi Worker
// (relay/kpi.js), the number of people online from the game relay itself.
type Totals={opened:number,reached:number,moved:number,minute:number,hours:number,reachedShare:number|null,minutesEach:number|null}
type Kpi={hours:number,at:number,start:number,now:Totals&{signups:number},before:(Totals&{signups:number})|null,nextDay:number|null,
  series:{at:number,players:number,hours:number}[],devices:(Totals&{device:string})[],sources:{name:string,players:number}[],
  days:{day:number,players:number,fresh:number,nextDay:number|null,week:number|null}[],faults:{issue:string,players:number}[],
  frameRate:{groups:{device:string,os:string,fps:number|null,slow:number|null,players:number,before:number|null}[],series:unknown[]},
  over:Record<string,Values>,ai:Record<'looked'|'went'|'started'|'opened'|'live',number>}
type Values=(number|null)[]
type Moment={label:string,open:boolean}
// What a graph button opens. One count is drawn as columns, everything else as lines.
type Graph={title:string,hint?:string,kind:'count'|'percent'|'tenth',unit?:string,moments:Moment[],lines:{name:string,values:Values}[]}

const local=location.hostname==='localhost'||location.hostname==='127.0.0.1'
const service=local?'http://127.0.0.1:8789/':'https://zp-kpi.vl-tansky.workers.dev/'
const cities=local?'http://127.0.0.1:8787/cities':'https://zp-multiplayer.vl-tansky.workers.dev/cities'

if(english)addWords((await import('./en.ts')).default)
const app=document.getElementById('app')!

const whole=new Intl.NumberFormat(locale)
const count=(n:number)=>whole.format(Math.round(n))
const tenth=(n:number)=>decimal(n.toFixed(1))
const percent=(n:number|null)=>n===null?'—':Math.round(n*100)+'%'
const clock=new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit'})
const date=new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',timeZone:'UTC'})
const full=new Intl.DateTimeFormat(locale,{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})
const dayName=(d:number)=>date.format(d*86400000)

function el<K extends keyof HTMLElementTagNameMap>(tag:K,cls='',...inside:(Node|string)[]){
  const e=document.createElement(tag)
  if(cls)e.className=cls
  e.append(...inside)
  return e
}
const card=(title:string,hint:string,...inside:Node[])=>el('section','card',el('h2','',title),...(hint?[el('p','hint',hint)]:[]),...inside)

type Cell=string|Node
const opener=(graph:Graph)=>{
  const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path'),b=el('button','more')
  icon.setAttribute('viewBox','0 0 20 20')
  icon.setAttribute('aria-hidden','true')
  path.setAttribute('d','M3 3v14h14M6 13l3.5-4 3 2.5L17 6')
  icon.append(path)
  b.append(icon)
  b.type='button'
  b.title=tr('Показати в часі')
  b.ariaLabel=tr('Показати в часі')+': '+graph.title
  b.onclick=()=>show(graph)
  return b
}
const named=(name:string,graph:Graph)=>el('span','named',name,' ',opener(graph))

function table(heads:Cell[],rows:Cell[][]){
  const head=el('tr','',...heads.map(h=>el('th','',h)))
  const body=rows.map(r=>el('tr','',...r.map((c,i)=>{
    const cell=el(i?'td':'th','',c)
    if(!i)cell.setAttribute('scope','row')
    return cell
  })))
  return el('div','scroll',el('table','',el('thead','',head),el('tbody','',...body)))
}

// Growth against the previous period of the same length. Every tile is better when higher.
function change(now:number|null,before:number|null|undefined,points=false){
  if(now===null||before===null||before===undefined||!before)return
  const by=Math.round(points?(now-before)*100:(now/before-1)*100)
  const out=el('small','change',(by>0?'▲ +':by<0?'▼ −':'')+Math.abs(by)+(points?tr(' в. п.'):'%'),' ',el('span','',tr('до попереднього періоду')))
  out.dataset.way=by>0?'up':by<0?'down':'same'
  return out
}
function tile(label:string,value:string,note:string,graph:Graph,delta?:HTMLElement){
  return el('section','tile',el('h2','',label),opener(graph),el('strong','',value),...(delta?[delta]:[]),el('p','hint',note))
}

function bars(rows:{name:string,value:number,note?:string,graph:Graph}[]){
  const top=Math.max(1,...rows.map(r=>r.value))
  return el('ul','bars',...rows.map(r=>{
    const fill=el('i')
    fill.style.width=(r.value&&Math.max(.5,100*r.value/top))+'%'
    return el('li','',el('span','name',named(r.name,r.graph)),el('span','value',count(r.value),...(r.note?[' ',el('small','',r.note)]:[])),el('span','track',fill))
  }))
}

function roundTop(max:number){
  const step=10**Math.floor(Math.log10(Math.max(1,max)))
  return [1,2,4,5,10].map(n=>n*step).find(n=>n>=max)!
}
function columns(title:string,data:{label:string,value:number,open:boolean}[],unit:string){
  const top=roundTop(Math.max(...data.map(d=>d.value))),plot=el('div','plot')
  for(const line of [1,.5,0]){
    const rule=el('span','rule',el('small','',count(top*line)))
    rule.style.bottom=100*line+'%'
    plot.append(rule)
  }
  const every=Math.ceil(data.length/6)
  const columns=el('div','columns')
  data.forEach((d,i)=>{
    const words=d.label+': '+count(d.value)+' '+unit+(d.open?tr(' · ще триває'):'')
    const fill=el('i'),tip=el('span','tip',el('b','',count(d.value)+' '+unit),el('small','',d.label+(d.open?tr(' · ще триває'):'')))
    fill.style.height=100*d.value/top+'%'
    const column=el('button','column',fill,tip)
    column.type='button'
    column.ariaLabel=words
    if(d.open)column.dataset.open=''
    if(i<2)column.dataset.edge='start'
    if(i>data.length-3&&data.length>3)column.dataset.edge='end'
    if((data.length-1-i)%every===0)column.append(el('small','tick',d.label))
    columns.append(column)
  })
  plot.append(columns)
  const details=el('details','',el('summary','',tr('Таблицею')),table([tr('Час'),title],data.map(d=>[d.label,count(d.value)])))
  return [plot,details]
}

const systems=[{key:'phone.ios',name:'iPhone, iPad'},{key:'phone.android',name:'Android'},{key:'desktop.win',name:'Windows'},{key:'desktop.mac',name:'Mac'}]
const formats={count,percent,tenth}
const finest={count:4,percent:.1,tenth:1}
// Lines share one scale that starts near the lowest value: a gain of three frames
// would be invisible from zero. The lines carry no area, so nothing looks smaller than it is.
// Counts start at zero.
function lines({kind,moments,lines:series}:Graph){
  const all=series.flatMap(l=>l.values).filter(v=>v!==null)
  if(!all.length)return [el('p','hint',tr('Ще замало даних'))]
  const say=(v:number|null)=>v===null?'—':formats[kind](v)
  const bottom=kind==='count'?0:Math.min(...all),top=Math.max(...all),rough=Math.max((top-bottom)/4,finest[kind]/2),unit=10**Math.floor(Math.log10(rough))
  const step=[1,2,5,10].map(n=>n*unit).find(n=>n>=rough*.999)!
  const first=Math.floor(bottom/step+1e-9),last=Math.max(first+2,Math.ceil(top/step-1e-9)),low=first*step,high=last*step
  const data=moments.map((m,i)=>({...m,values:series.map(l=>l.values[i])}))
  const x=(i:number)=>100*(i+.5)/data.length,y=(v:number)=>100*(high-v)/(high-low)
  const plot=el('div','plot lines'),every=Math.ceil(data.length/6)
  for(let n=first;n<=last;n++){
    const rule=el('span','rule',el('small','',kind==='tenth'&&step>=1?count(n*step):say(n*step)))
    rule.style.top=y(n*step)+'%'
    plot.append(rule)
  }
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
  svg.setAttribute('viewBox','0 0 100 100')
  svg.setAttribute('preserveAspectRatio','none')
  svg.setAttribute('aria-hidden','true')
  plot.append(svg)
  series.forEach((_,s)=>{
    let path='',pen=false
    data.forEach((d,i)=>{
      const v=d.values[s]
      if(v===null){pen=false;return}
      path+=(pen?'L':'M')+x(i).toFixed(2)+' '+y(v).toFixed(2)
      pen=true
      // The last point, and one with no neighbour to draw a line to.
      if(d.values[s]!==null&&(data.slice(i+1).every(n=>n.values[s]===null)||data[i-1]?.values[s]==null&&data[i+1]?.values[s]==null)){
        const dot=el('i','dot')
        dot.dataset.line=String(s)
        dot.style.left=x(i)+'%'
        dot.style.top=y(v)+'%'
        plot.append(dot)
      }
    })
    const line=document.createElementNS(ns,'path')
    line.setAttribute('d',path)
    line.dataset.line=String(s)
    svg.append(line)
  })
  const columns=el('div','columns')
  data.forEach((d,i)=>{
    const when=d.label+(d.open?tr(' · ще триває'):''),tip=el('span','tip',el('small','',when),...series.map((s,n)=>{
      const mark=el('i','key')
      mark.dataset.line=String(n)
      return el('span','',mark,el('b','',say(d.values[n])),' '+s.name)
    }))
    const column=el('button','column',tip)
    column.type='button'
    column.ariaLabel=when+': '+series.map((s,n)=>s.name+' '+say(d.values[n])).join(', ')
    if(x(i)<50)column.dataset.edge='start'
    else column.dataset.edge='end'
    if((data.length-1-i)%every===0)column.append(el('small','tick',d.label))
    columns.append(column)
  })
  plot.append(columns)
  const legend=el('ul','legend',...series.map((s,n)=>{
    const mark=el('i','key')
    mark.dataset.line=String(n)
    return el('li','',mark,s.name)
  }))
  return [...(series.length>1?[legend]:[]),plot,el('details','',el('summary','',tr('Таблицею')),table([tr('Час'),...series.map(s=>s.name)],
    data.map(d=>[d.label,...d.values.map(v=>say(v))])))]
}

// The graph behind a button. Closing it returns the reader to the same number.
function show(graph:Graph){
  const {title,hint,kind,unit='',moments,lines:series}=graph,box=el('dialog','graph'),close=el('button','close','×')
  const plain=kind==='count'&&series.length===1
  close.type='button'
  close.ariaLabel=tr('Закрити')
  close.onclick=()=>box.close()
  box.ariaLabel=title
  box.append(el('header','',el('h2','',title),close),...(hint?[el('p','hint',hint)]:[]),
    ...(plain?columns(title,moments.map((m,i)=>({...m,value:series[0].values[i]??0})),unit):lines(graph)))
  box.onclick=e=>{if(e.target===box)box.close()}
  box.onclose=()=>box.remove()
  document.body.append(box)
  box.showModal()
}

const sourceNames:Record<string,string>={direct:tr('Напряму'),other:tr('Інші')}
const deviceNames:Record<string,string>={phone:tr('Телефон'),desktop:tr('Комп’ютер')}
const faultNames:Record<string,string>={multiplayer:tr('Зв’язок із сервером'),resource:tr('Не завантажився файл'),webgl:tr('Зникла картинка'),
  radio:tr('Радіо'),startup:tr('Запуск гри'),stalled:tr('Завантаження зависло'),runtime:tr('Помилка в коді')}

function draw(kpi:Kpi){
  const {now,before}=kpi,hourly=kpi.hours===24
  const label=(at:number)=>hourly?clock.format(at*3600000):dayName(at)
  const line=kpi.series.map((s,i)=>({...s,label:label(s.at),open:i===kpi.series.length-1}))
  const moments:Moment[]=line.map(({label,open})=>({label,open}))
  const sizeName=hourly?tr('За годинами, останні 24 години'):kpi.hours===168?tr('За днями, останні 7 днів'):tr('За днями, останні 30 днів')
  const over=(key:string):Values=>kpi.over[key]??moments.map(()=>null)
  const one=(title:string,key:string,kind:Graph['kind']='count',unit=tr('гравців'),hint='',name=title):Graph=>
    ({title,kind,unit,moments,hint:[sizeName,hint].filter(Boolean).join('. '),lines:[{name,values:over(key)}]})
  const both=(title:string,key:string,kind:Graph['kind'],hint=''):Graph=>
    ({...one(title,key,kind,'',hint),lines:kpi.devices.map(d=>({name:deviceNames[d.device],values:over(d.device+'.'+key)}))})
  const each=(title:string,key:string,kind:Graph['kind'],hint=''):Graph=>
    ({...one(title,key,kind,'',hint),lines:systems.map(s=>({name:s.name,values:over(key+'.'+s.key)}))})
  const past=[...kpi.days].reverse()
  const daily=(title:string,key:'players'|'fresh'|'nextDay'|'week'):Graph=>({title,kind:key==='players'||key==='fresh'?'count':'percent',unit:tr('гравців'),
    hint:tr('За днями, останні 14 днів'),moments:past.map((d,i)=>({label:dayName(d.day),open:i===past.length-1})),lines:[{name:title,values:past.map(d=>d[key])}]})
  const thin=tr('Точку з менш ніж 10 гравцями пропускаємо'),perPlayer=tr('Хвилини на кожного, хто грав у цей час')
  const steps:[string,number,string][]=[[tr('Відкрили сторінку'),now.opened,'opened'],[tr('Дійшли до міста'),now.reached,'players'],[tr('Почали рухатися'),now.moved,'moved'],[tr('Грали хвилину'),now.minute,'minute']]
  const osNames:Record<string,string>={linux:'Linux',...Object.fromEntries(systems.map(s=>[s.key.split('.')[1],s.name]))}
  const compared=kpi.frameRate.groups.some(g=>g.before!==null)
  const signed=(n:number)=>(n>0?'+':n<0?'−':'')+tenth(Math.abs(n))
  const perSecond=tr('Кадри за секунду'),slowTime=tr('Повільний час')
  const rates=table(['',tr('Кадри'),...(compared?[tr('Зміна')]:[]),named(slowTime,each(slowTime,'slow','percent',thin)),named(tr('Гравці'),each(tr('Гравці'),'measured','count'))],kpi.frameRate.groups.map(g=>{
    const name=g.os?osNames[g.os]:deviceNames[g.device]
    return [named(name,one(perSecond+': '+name,['fps',g.device,g.os].filter(Boolean).join('.'),'tenth','',thin,name)),g.fps===null?'—':tenth(g.fps),
      ...(compared?[g.fps===null||g.before===null?'—':signed(g.fps-g.before)]:[]),percent(g.slow),count(g.players)]
  }))
  rates.querySelectorAll('tbody tr').forEach((row,i)=>row.classList.toggle('part',!!kpi.frameRate.groups[i].os))
  // People at first, then changes: one person can send several.
  const way:[string,keyof Kpi['ai'],string][]=[[tr('Відкрили вікно ChatGPT'),'looked',tr('гравців')],[tr('Перейшли до ChatGPT'),'went',tr('гравців')],
    [tr('ChatGPT почав роботу'),'started',tr('змін')],[tr('Створено PR'),'opened','PR'],[tr('Влито в гру'),'live','PR']]
  const chatgpt=card(tr('Зміни від гравців через ChatGPT'),tr('Перші два кроки — гравці, далі — зміни. Відсоток від попереднього кроку. Рахуємо з 1 січня, 22:54.'),
    bars(way.map(([name,key,unit],i)=>{
      const value=kpi.ai[key],last=i?kpi.ai[way[i-1][1]]:0
      return {name,value,note:i?percent(last?value/last:null):'',graph:one(name,'ai.'+key,'count',unit)}
    })))
  const back=daily(tr('Повернулися наступного дня'),'nextDay')
  const body=el('div','grid',
    tile(tr('Гравці'),count(now.reached),tr('різних людей дійшли до міста'),one(tr('Гравці'),'players'),change(now.reached,before?.reached)),
    tile(tr('Дійшли до міста'),percent(now.reachedShare),tr('з тих, хто відкрив сторінку'),one(tr('Дійшли до міста'),'reachedShare','percent','',thin),change(now.reachedShare,before?.reachedShare,true)),
    tile(tr('Час гри'),now.minutesEach===null?'—':tenth(now.minutesEach)+tr(' хв'),tr('на гравця · усього ')+count(now.hours)+tr(' год'),one(tr('Час гри'),'minutesEach','tenth','',perPlayer),change(now.minutesEach,before?.minutesEach)),
    tile(tr('Повернулися наступного дня'),percent(kpi.nextDay),kpi.nextDay===null?tr('з’явиться, коли мине наступний день'):tr('з нових гравців за 14 днів'),back),
    tile(tr('Нові облікові записи'),count(now.signups),tr('реєстрації за період'),one(tr('Нові облікові записи'),'signups','count',tr('реєстрацій')),change(now.signups,before?.signups)),
    card(tr('Гравці в часі'),'',...columns(tr('Гравці'),line.map(s=>({label:s.label,value:s.players,open:s.open})),tr('гравців'))),
    card(tr('Години гри в часі'),'',...columns(tr('Години гри'),line.map(s=>({label:s.label,value:s.hours,open:s.open})),tr('год'))),
    card(tr('Де губимо гравців'),tr('Відсоток від тих, хто відкрив сторінку'),bars(steps.map(([name,value,key])=>({name,value,note:percent(now.opened?value/now.opened:null),graph:one(name,key)})))),
    card(tr('Звідки приходять'),'',bars(kpi.sources.map(s=>{
      const name=sourceNames[s.name]??s.name
      return {name,value:s.players,graph:one(name,'source.'+s.name)}
    }))),
    card(tr('Телефон і комп’ютер'),'',table(['',...kpi.devices.map(d=>deviceNames[d.device])],[
      [named(tr('Гравці'),both(tr('Гравці'),'players','count')),...kpi.devices.map(d=>count(d.reached))],
      [named(tr('Дійшли до міста'),both(tr('Дійшли до міста'),'reachedShare','percent',thin)),...kpi.devices.map(d=>percent(d.reachedShare))],
      [named(tr('Хвилин на гравця'),both(tr('Хвилин на гравця'),'minutesEach','tenth',perPlayer)),...kpi.devices.map(d=>d.minutesEach===null?'—':tenth(d.minutesEach))]])),
    card(tr('Проблеми'),tr('Скільки гравців бачили кожну хоча б раз'),bars(kpi.faults.map(f=>{
      const name=faultNames[f.issue]??f.issue
      return {name,value:f.players,graph:one(name,'fault.'+f.issue)}
    }))),
    card(tr('Кадри за секунду за пристроями'),tr('Середнє за весь час гри. Повільний час — частка, коли було менш ніж 20 кадрів.'),rates),
    card(tr('Як змінюються кадри за секунду'),thin,...lines(each(perSecond,'fps','tenth'))),
    chatgpt,
    card(tr('Повернення за днями'),tr('Останні 14 днів, незалежно від вибраного періоду'),table([tr('День'),named(tr('Гравці'),daily(tr('Гравці'),'players')),named(tr('Нові'),daily(tr('Нові гравці'),'fresh')),
      named(tr('Наступного дня'),back),named(tr('Через тиждень'),daily(tr('Повернулися через тиждень'),'week'))],
      kpi.days.map(d=>[dayName(d.day),count(d.players),count(d.fresh),percent(d.nextDay),percent(d.week)]))))
  chatgpt.classList.add('wide')
  body.lastElementChild!.classList.add('wide')
  const late=kpi.start*1000>kpi.at-kpi.hours*3600000
  const crowd=one(tr('Грали одночасно'),'online','count',tr('гравців'),tr('Середня кількість, порахована з часу гри'))
  const foot=el('p','foot',(late?tr('Дані є лише з ')+full.format(kpi.start*1000)+'. ':'')+
    tr('Людину рахуємо за браузером: інший пристрій чи очищений браузер — це нова людина. Дні — за часом Ізраїлю.'))
  return {parts:[body,foot],crowd}
}

function start(){
  let hours=24,turn=0,drawn=false,online:HTMLElement
  const out=el('div','out'),more=el('div'),state=el('output','state'),choice=el('div','choice')
  const sizes:[number,string][]=[[24,tr('24 години')],[168,tr('7 днів')],[720,tr('30 днів')]]
  choice.setAttribute('role','group')
  choice.ariaLabel=tr('Період')
  for(const [size,name] of sizes){
    const b=el('button','',name)
    b.type='button'
    b.ariaPressed=String(size===hours)
    b.onclick=()=>{
      hours=size
      for(const other of choice.children)other.ariaPressed=String(other===b)
      void load()
    }
    choice.append(b)
  }
  const chat=el('a','',tr('Чат')),game=el('a','go',tr('Грати'))
  chat.href='/zp-chat/'
  game.href='/zp/'
  app.replaceChildren(el('header','top',el('h1','',tr('Показники')),chat,game),
    el('section','online',online=el('div'),more),el('div','tools',choice,state),out)

  async function live(){
    try{
      const reply=await fetch(cities,{cache:'no-store'})
      if(!reply.ok)throw new Error('cities '+reply.status)
      const {seats,online:list}=await reply.json() as {seats:number,online:number[]}
      const busy=list.map((n,i)=>({n,i})).filter(c=>c.n)
      online.replaceChildren(el('strong','',count(list.reduce((a,b)=>a+b,0))),el('span','',tr('онлайн зараз')),
        el('small','',busy.map(c=>tr('Сервер')+' '+(c.i+1)+': '+c.n+' / '+seats).join(' · ')))
    }catch(error){
      console.warn('Online:',error)
      online.replaceChildren(el('strong','','—'),el('span','',tr('онлайн зараз')),el('small','',tr('Ігровий сервер не відповів')))
    }
  }
  async function load(){
    const mine=++turn
    out.ariaBusy='true'
    state.textContent=tr('Рахуємо…')
    try{
      const {badge}=await readSession()
      if(!badge)throw new Error('no badge')
      const reply=await fetch(service+'?hours='+hours,{headers:{Authorization:'Bearer '+badge}})
      if(!reply.ok)throw new Error('kpi '+reply.status)
      const kpi=await reply.json() as Kpi
      if(mine!==turn)return
      const {parts,crowd}=draw(kpi)
      out.replaceChildren(...parts)
      more.replaceChildren(opener(crowd))
      drawn=true
      state.textContent=tr('Оновлено о ')+clock.format(kpi.at)
    }catch(error){
      console.warn('KPI:',error)
      if(mine!==turn)return
      // Old numbers under a newly chosen period would lie.
      if(!drawn||out.dataset.hours!==String(hours)){
        out.replaceChildren()
        more.replaceChildren()
      }
      state.textContent=tr('Не вдалося завантажити показники. Спробуємо ще раз за п’ять хвилин.')
    }
    out.dataset.hours=String(hours)
    out.ariaBusy='false'
  }
  void live()
  void load()
  setInterval(()=>{if(!document.hidden)void live()},30000)
  setInterval(()=>{if(!document.hidden)void load()},300000)
}

void admitAdmin(app,{title:tr('Показники'),back:'/zp-kpi',guest:tr('Показники бачать лише адміністратори.'),
  denied:tr('Цей обліковий запис не має доступу до показників.')},start)
