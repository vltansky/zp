import {hostedAccounts,saveScope} from '../playerSave.ts'
import {openPlayerAccount} from '../accountEntry.ts'
import type {Progress} from '../games/progress.ts'
import {esc,money} from '../games/text.ts'
import type {Game,Result} from '../games/types.ts'
import {locale,tr} from '../i18n.ts'
import {telemetry} from '../telemetry.ts'
import {daysOf,idOf,kyivDay,payOf,prizeDay,streak} from './calendar.ts'
import {coming,eveningLine,eveOf,evePay,evening,sayComing,startTime} from './evening.ts'
import {errandGame} from './errandRun.ts'
import {borrowed,taskOf,type Errand} from './tasks.ts'

export type DailyJob={id:`daily-${string}`;kind:'daily';level:0;title:string;errand:Errand}
type Foot=[string,()=>void][]
interface Page{eyebrow:string;title:string;lead?:string;body:string;foot:Foot;back:()=>void}
interface Host{
  progress:Progress
  page(o:Page):void
  /** The task of the list with this id: its card with the button to start. */
  mission(id:string):void
  start(job:DailyJob,game:Game):void
  /** Shows the payout once the page is closed. */
  paid(amount:number):void
  close():void
  list():void
  touch:boolean
}
export const dailyStyle=`
#gameDesk .daily{flex-wrap:nowrap;align-items:center;background:linear-gradient(110deg,#ffd166,#ff9f68);padding-left:18px;text-align:left}
#gameDesk .daily::before{content:none}
#gameDesk .eve{background:linear-gradient(110deg,#7eead8,#8fb8ff)}
#gameDesk .eve small{color:#12323a}
#gameDesk .daily b{display:block;font-style:normal}
#gameDesk .daily small{display:block;color:#3b2a16;font-weight:600}
#gameDesk .daily>span{white-space:nowrap}
#gameDesk .daily>span:first-child{white-space:normal}
#gameDesk .streak{margin:14px 22px;padding:13px 15px;border:1px solid var(--line);border-radius:11px}
#gameDesk .streak ol{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin:10px 0 8px;padding:0}
#gameDesk .streak li{display:grid;place-items:center;height:34px;border-radius:9px;background:oklch(1 0 0/.08);color:var(--muted);font-weight:650;font-variant-numeric:tabular-nums}
#gameDesk .streak li.on{background:var(--gold);color:var(--bg)}
#gameDesk .streak li:last-child:not(.on){box-shadow:inset 0 0 0 2px #f0745e}
#gameDesk .streak li:last-child.on{background:#f0745e}
#gameDesk .streak p{margin:0;font-size:.88rem;color:var(--muted)}
#gameDesk .tomorrow{display:grid;gap:10px;margin:14px 22px;padding:13px 15px;border-radius:11px;background:#123740}
#gameDesk .tomorrow div{display:grid;gap:1px}
#gameDesk .tomorrow small{color:#b9d6dc}
#gameDesk .tomorrow b{font-weight:650}
@media(max-width:460px){#gameDesk :is(.streak,.tomorrow){margin-inline:16px}}
`

// The task of the day in the window of the tasks: the line on top of the list, the
// card, the streak, and the last page that tells what comes tomorrow.
export function dailyDesk(host:Host){
  const now=()=>streak(daysOf(host.progress.results))
  const label=(day:number)=>new Date(day*864e5).toLocaleDateString(locale,{day:'numeric',month:'long',timeZone:'UTC'})
  const row=(n:number)=>'<ol aria-hidden="true">'+Array.from({length:prizeDay},(_,i)=>'<li'+(i<n?' class="on"':'')+'>'+(i+1===prizeDay&&i>=n?'★':i+1)+'</li>').join('')+'</ol>'
  function strip(){
    const {count,longest}=now(),won=longest>=prizeDay
    return '<section class="streak"><b>'+(count?tr('Днів поспіль: ')+count:tr('Почніть свою серію'))+'</b>'+row(count)+
      '<p>'+(won?tr('Коралова фарба ваша. Її можна вибрати в меню «Транспорт».'):tr('Сьомий день дарує коралову фарбу для авто.'))+' '+tr('Один день можна пропустити.')+'</p></section>'
  }
  function tomorrow(){
    const day=kyivDay(),{done,count}=now(),next=taskOf(day+1)
    return '<section class="tomorrow"><div><small>'+tr('Завтра')+' · '+money(payOf(count+1))+'</small><b>'+esc(next.title)+'</b><small>'+esc(next.place)+'</small></div>'+
      (done?'':'<div><small>'+tr('Ще сьогодні')+' · '+money(payOf(count+1))+'</small><b>'+esc(taskOf(day).title)+'</b></div>')+
      (e=>'<div><small>'+(e.today?tr('Сьогодні ввечері'):tr('Завтра ввечері'))+' · '+money(evePay.won)+'</small><b>'+tr('Великий матч 5 на 5 о ')+startTime(e.start)+'</b></div>')(evening())+'</section>'
  }
  // A guest's streak lives in this browser only. The second day is the first one worth keeping.
  const unsaved=()=>hostedAccounts&&!saveScope&&now().count>=2
  const offer=()=>{
    if(!unsaved())return ''
    telemetry?.used('daily','save-shown')
    return '<p class="help">'+tr('Серія зберігається лише в цьому браузері. Увійдіть, і вона буде з вами на будь-якому пристрої.')+'</p>'
  }
  const save=():Foot=>unsaved()?[[tr('Зберегти серію'),()=>{telemetry?.used('daily','save');host.close();openPlayerAccount('connect')}]]:[]
  const leave=():[string,()=>void]=>[tr('Вільна їзда'),host.close]
  function farewell(title:string,eyebrow:string,top=''){
    telemetry?.used('daily','tomorrow')
    host.page({eyebrow,title,body:top+strip()+tomorrow()+offer(),back:host.close,foot:[...save(),leave(),[tr('До списку'),host.list]]})
  }
  return {
    /** The line above all tasks. */
    entry(){
      const day=kyivDay(),task=taskOf(day),{count,done}=now()
      return '<button type="button" class="cup daily"><span><small>'+(done?tr('Завдання дня виконано'):tr('Завдання дня'))+(count?' · '+tr('днів поспіль: ')+count:'')+'</small><b>'+esc(done?tr('Завтра: ')+taskOf(day+1).title:task.title)+'</b></span><span>'+(done?'✓':money(payOf(count+1)))+'　›</span></button>'
    },
    open(from:'menu'|'road'='menu'){
      const day=kyivDay(),task=taskOf(day),{count,done}=now(),eyebrow=tr('Завдання дня')+' · '+label(day)
      telemetry?.used('daily','open-'+from)
      if(done){farewell(tr('На сьогодні все'),eyebrow);return}
      if(borrowed(task)){host.mission(task.mission);return}
      const job:DailyJob={id:`daily-${task.id}`,kind:'daily',level:0,title:task.title,errand:task},game=errandGame(task)
      host.page({eyebrow,title:task.title,lead:task.place,back:from==='menu'?host.list:host.close,
        body:'<div class="talk"><span class="who">'+esc(task.who)+'</span><p>'+esc(task.intro)+'</p></div>'+strip()+
          '<p class="help">'+esc(game.help(host.touch,0))+' '+tr('Заробіток')+' '+money(payOf(count+1))+'.</p>',
        foot:[[tr('Почати'),()=>host.start(job,game)],[tr('До списку'),host.list]]})
    },
    /** True if this task of the list is today's and still waits to be done. */
    wanted:(mission:string)=>{const task=taskOf(kyivDay());return borrowed(task)&&task.mission===mission&&!now().done},
    /** Writes the day down and pays. The day is the one on which the task was started. */
    complete(day:number){
      const days=daysOf(host.progress.results)
      if(days.includes(day))return 0
      const {count}=streak([...days,day].sort((a,b)=>a-b),day),{added}=host.progress.bank(idOf(day),payOf(count))
      telemetry?.used('daily',saveScope?'done-member':'done-guest')
      telemetry?.used('daily','streak-'+Math.min(count,30))
      if(count===prizeDay)telemetry?.used('reward-unlock','coral')
      host.paid(added)
      return added
    },
    /** The page after an errand. */
    finished(job:DailyJob,added:number){
      farewell(tr('Готово!'),job.title,'<div class="talk"><span class="who">'+esc(job.errand.who)+'</span><p>'+tr('Дякую, виручили!')+' +₴'+added+'</p></div>')
    },
    /** The evening match in the list of things to do. */
    evening(){
      const {day}=evening()
      return '<button type="button" class="cup daily eve" aria-pressed="'+coming(day)+'"><span><small>'+tr('Славутич-Арена · щовечора')+'</small><b>'+eveningLine()+'</b></span><span>'+(coming(day)?'✓ '+tr('Ви йдете'):tr('Прийду'))+'</span></button>'
    },
    toggleEvening(){
      const {day}=evening(),yes=!coming(day)
      sayComing(yes?day:undefined)
      telemetry?.used('evening',yes?'going-menu':'not-going')
      host.list()
    },
    /** The evening pays once, and a win after a lost match adds the difference. */
    settle(id:string,result:Result){
      const e=evening()
      if(id!=='five-online'||!result.met[2]||!e.live)return
      const won=result.met[1],{added}=host.progress.bank(eveOf(e.day),won?evePay.won:evePay.played)
      telemetry?.used('evening',won?'paid-won':'paid-played')
      result.rows.push([tr('Вечірній матч'),added?'+₴'+added:tr('Уже отримано')])
      if(added)host.paid(added)
    },
    strip,tomorrow
  }
}
