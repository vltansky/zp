import {admitAdmin,readSession} from './adminGate.ts'
import {addWords,decimal,english,locale,tr} from './i18n.ts'

// The main numbers for admins, at /zp-kpi. Totals come from the zp-kpi Worker
// (relay/kpi.js), the number of people online from the game relay itself.
type Totals={opened:number,reached:number,moved:number,minute:number,hours:number,reachedShare:number|null,minutesEach:number|null}
type Kpi={hours:number,at:number,start:number,now:Totals&{signups:number},before:(Totals&{signups:number})|null,nextDay:number|null,
  series:{at:number,players:number,hours:number}[],devices:(Totals&{device:string})[],sources:{name:string,players:number}[],
  days:{day:number,players:number,fresh:number,nextDay:number|null,week:number|null}[],faults:{issue:string,players:number}[],
  frameRate:{groups:{device:string,os:string,fps:number|null,slow:number|null,players:number,before:number|null}[],series:({at:number}&Record<System,number|null>)[]}}
type System='ios'|'android'|'win'|'mac'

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

function table(heads:string[],rows:string[][]){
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
function tile(label:string,value:string,note:string,delta?:HTMLElement){
  return el('section','tile',el('h2','',label),el('strong','',value),...(delta?[delta]:[]),el('p','hint',note))
}

function bars(rows:{name:string,value:number,note?:string}[]){
  const top=Math.max(1,...rows.map(r=>r.value))
  return el('ul','bars',...rows.map(r=>{
    const fill=el('i')
    fill.style.width=Math.max(.5,100*r.value/top)+'%'
    return el('li','',el('span','name',r.name),el('span','value',count(r.value),...(r.note?[' ',el('small','',r.note)]:[])),el('span','track',fill))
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

// Lines share one scale that starts near the lowest value: a gain of three frames
// would be invisible from zero. The lines carry no area, so nothing looks smaller than it is.
const systems:{key:System,name:string}[]=[{key:'ios',name:'iPhone, iPad'},{key:'android',name:'Android'},{key:'win',name:'Windows'},{key:'mac',name:'Mac'}]
function lines(data:{label:string,open:boolean,values:(number|null)[]}[]){
  const all=data.flatMap(d=>d.values).filter(v=>v!==null)
  if(!all.length)return [el('p','hint',tr('Ще замало даних'))]
  const low=Math.max(0,Math.floor(Math.min(...all)/10)*10),high=Math.max(low+20,Math.ceil(Math.max(...all)/10)*10)
  const x=(i:number)=>100*(i+.5)/data.length,y=(v:number)=>100*(high-v)/(high-low)
  const plot=el('div','plot lines'),every=Math.ceil(data.length/6)
  for(let v=low;v<=high;v+=10){
    const rule=el('span','rule',el('small','',count(v)))
    rule.style.top=y(v)+'%'
    plot.append(rule)
  }
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
  svg.setAttribute('viewBox','0 0 100 100')
  svg.setAttribute('preserveAspectRatio','none')
  svg.setAttribute('aria-hidden','true')
  plot.append(svg)
  systems.forEach((_,s)=>{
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
    const when=d.label+(d.open?tr(' · ще триває'):''),tip=el('span','tip',el('small','',when),...systems.map((s,n)=>{
      const mark=el('i','key')
      mark.dataset.line=String(n)
      return el('span','',mark,el('b','',d.values[n]===null?'—':tenth(d.values[n])),' '+s.name)
    }))
    const column=el('button','column',tip)
    column.type='button'
    column.ariaLabel=when+': '+systems.map((s,n)=>s.name+' '+(d.values[n]===null?'—':tenth(d.values[n]))).join(', ')
    if(x(i)<50)column.dataset.edge='start'
    else column.dataset.edge='end'
    if((data.length-1-i)%every===0)column.append(el('small','tick',d.label))
    columns.append(column)
  })
  plot.append(columns)
  const legend=el('ul','legend',...systems.map((s,n)=>{
    const mark=el('i','key')
    mark.dataset.line=String(n)
    return el('li','',mark,s.name)
  }))
  return [legend,plot,el('details','',el('summary','',tr('Таблицею')),table([tr('Час'),...systems.map(s=>s.name)],
    data.map(d=>[d.label,...d.values.map(v=>v===null?'—':tenth(v))])))]
}

const sourceNames:Record<string,string>={direct:tr('Напряму'),other:tr('Інші')}
const deviceNames:Record<string,string>={phone:tr('Телефон'),desktop:tr('Комп’ютер')}
const faultNames:Record<string,string>={multiplayer:tr('Зв’язок із сервером'),resource:tr('Не завантажився файл'),webgl:tr('Зникла картинка'),
  radio:tr('Радіо'),startup:tr('Запуск гри'),stalled:tr('Завантаження зависло'),runtime:tr('Помилка в коді')}

function draw(kpi:Kpi){
  const {now,before}=kpi,hourly=kpi.hours===24
  const label=(at:number)=>hourly?clock.format(at*3600000):dayName(at)
  const line=kpi.series.map((s,i)=>({...s,label:label(s.at),open:i===kpi.series.length-1}))
  const steps:[string,number][]=[[tr('Відкрили сторінку'),now.opened],[tr('Дійшли до міста'),now.reached],[tr('Почали рухатися'),now.moved],[tr('Грали хвилину'),now.minute]]
  const osNames:Record<string,string>={linux:'Linux',...Object.fromEntries(systems.map(s=>[s.key,s.name]))}
  const compared=kpi.frameRate.groups.some(g=>g.before!==null)
  const signed=(n:number)=>(n>0?'+':n<0?'−':'')+tenth(Math.abs(n))
  const rates=table(['',tr('Кадри'),...(compared?[tr('Зміна')]:[]),tr('Повільний час'),tr('Гравці')],kpi.frameRate.groups.map(g=>[
    g.os?osNames[g.os]:deviceNames[g.device],g.fps===null?'—':tenth(g.fps),...(compared?[g.fps===null||g.before===null?'—':signed(g.fps-g.before)]:[]),percent(g.slow),count(g.players)]))
  rates.querySelectorAll('tbody tr').forEach((row,i)=>row.classList.toggle('part',!!kpi.frameRate.groups[i].os))
  const body=el('div','grid',
    tile(tr('Гравці'),count(now.reached),tr('різних людей дійшли до міста'),change(now.reached,before?.reached)),
    tile(tr('Дійшли до міста'),percent(now.reachedShare),tr('з тих, хто відкрив сторінку'),change(now.reachedShare,before?.reachedShare,true)),
    tile(tr('Час гри'),now.minutesEach===null?'—':tenth(now.minutesEach)+tr(' хв'),tr('на гравця · усього ')+count(now.hours)+tr(' год'),change(now.minutesEach,before?.minutesEach)),
    tile(tr('Повернулися наступного дня'),percent(kpi.nextDay),kpi.nextDay===null?tr('з’явиться, коли мине наступний день'):tr('з нових гравців за 14 днів')),
    tile(tr('Нові облікові записи'),count(now.signups),tr('реєстрації за період'),change(now.signups,before?.signups)),
    card(tr('Гравці в часі'),'',...columns(tr('Гравці'),line.map(s=>({label:s.label,value:s.players,open:s.open})),tr('гравців'))),
    card(tr('Години гри в часі'),'',...columns(tr('Години гри'),line.map(s=>({label:s.label,value:s.hours,open:s.open})),tr('год'))),
    card(tr('Де губимо гравців'),tr('Відсоток від тих, хто відкрив сторінку'),bars(steps.map(([name,value])=>({name,value,note:percent(now.opened?value/now.opened:null)})))),
    card(tr('Звідки приходять'),'',bars(kpi.sources.map(s=>({name:sourceNames[s.name]??s.name,value:s.players})))),
    card(tr('Телефон і комп’ютер'),'',table(['',...kpi.devices.map(d=>deviceNames[d.device])],[
      [tr('Гравці'),...kpi.devices.map(d=>count(d.reached))],
      [tr('Дійшли до міста'),...kpi.devices.map(d=>percent(d.reachedShare))],
      [tr('Хвилин на гравця'),...kpi.devices.map(d=>d.minutesEach===null?'—':tenth(d.minutesEach))]])),
    card(tr('Проблеми'),tr('Скільки гравців бачили кожну хоча б раз'),bars(kpi.faults.map(f=>({name:faultNames[f.issue]??f.issue,value:f.players})))),
    card(tr('Кадри за секунду за пристроями'),tr('Середнє за весь час гри. Повільний час — частка, коли було менш ніж 20 кадрів.'),rates),
    card(tr('Як змінюються кадри за секунду'),tr('Точку з менш ніж 10 гравцями пропускаємо'),
      ...lines(kpi.frameRate.series.map((s,i)=>({...line[i],values:systems.map(({key})=>s[key])})))),
    card(tr('Повернення за днями'),tr('Останні 14 днів, незалежно від вибраного періоду'),table([tr('День'),tr('Гравці'),tr('Нові'),tr('Наступного дня'),tr('Через тиждень')],
      kpi.days.map(d=>[dayName(d.day),count(d.players),count(d.fresh),percent(d.nextDay),percent(d.week)]))))
  body.lastElementChild!.classList.add('wide')
  const late=kpi.start*1000>kpi.at-kpi.hours*3600000
  const foot=el('p','foot',(late?tr('Дані є лише з ')+full.format(kpi.start*1000)+'. ':'')+
    tr('Людину рахуємо за браузером: інший пристрій чи очищений браузер — це нова людина. Дні — за часом Ізраїлю.'))
  return [body,foot]
}

function start(){
  let hours=24,turn=0,drawn=false,online:HTMLElement
  const out=el('div','out'),state=el('output','state'),choice=el('div','choice')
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
    online=el('section','online'),el('div','tools',choice,state),out)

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
      out.replaceChildren(...draw(kpi))
      drawn=true
      state.textContent=tr('Оновлено о ')+clock.format(kpi.at)
    }catch(error){
      console.warn('KPI:',error)
      if(mine!==turn)return
      // Old numbers under a newly chosen period would lie.
      if(!drawn||out.dataset.hours!==String(hours))out.replaceChildren()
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
