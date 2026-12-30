import {tr} from '../i18n.ts'
import {random} from '../geography.ts'
import type {Goals,Result} from './types.ts'
import {clock} from './delivery.ts'

export type Food='pie'|'kvass'|'coffee'|'shawarma'
export interface Dish{name:string;short:string;price:number;time:number;slots:number;burns?:number}
// Hryvnia prices are estimates for a street kiosk in summer 2016, not a
// surveyed menu. Preparation times are for the game.
export const menu:{[k in Food]:Dish}={
  pie:{name:tr('Пиріжок'),short:tr('пиріжок'),price:7,time:.7,slots:1},
  kvass:{name:tr('Квас 0,5 л'),short:tr('квас'),price:9,time:2.1,slots:1},
  coffee:{name:tr('Кава'),short:tr('кава'),price:12,time:3.4,slots:2},
  shawarma:{name:tr('Шаурма'),short:tr('шаурма'),price:32,time:5.2,slots:2,burns:6.5}
}
export interface Day{
  seed:number
  foods:Food[]
  guests:number
  // Seconds between arrivals, first and last. The queue tightens towards the end.
  every:[number,number]
  patience:number
  most:number
  likes:{[k in Food]?:number}
  hour:number
  weather:string
  need:number
}
export const days:readonly Day[]=[
  {seed:5,foods:['pie','kvass','coffee'],guests:10,every:[8.5,6.2],patience:30,most:2,likes:{pie:3,coffee:3,kvass:1},hour:8.5,weather:'Clear',need:7},
  {seed:14,foods:['pie','kvass','coffee','shawarma'],guests:13,every:[7.6,5.6],patience:30,most:2,likes:{shawarma:4,pie:2,kvass:2,coffee:1},hour:13,weather:'Overcast',need:9}
]
export const goals=(d:Day):Goals=>[tr('Обслужити щонайменше ')+d.need+tr(' з ')+d.guests,tr('Ніхто не пішов, не дочекавшись'),d.foods.includes('shawarma')?tr('Не спалити шаурму й не затягувати чергу'):tr('Не затягувати чергу')]

// A line belongs to its speaker. One with a food is only said by somebody who
// orders it, the first line fits any order. Nobody mentions what the scene
// does not show, such as a dog or a wheelbarrow.
type Age='young'|'adult'|'old'
interface Person{name:string;woman:boolean;age:Age;says:[string,Food?][]}
const she=(name:string,age:Age,...says:[string,Food?][]):Person=>({name,woman:true,age,says}),he=(name:string,age:Age,...says:[string,Food?][]):Person=>({name,woman:false,age,says})
export const people:readonly Person[]=[
  he(tr('Студент'),'young',[tr('Щось таке, щоб до стипендії вистачило.')],[tr('Шаурму, тільки без цибулі.'),'shawarma']),
  she(tr('Медсестра'),'adult',[tr('Я з лікарні, маю п’ять хвилин.')],[tr('Каву, бо ще пів зміни попереду.'),'coffee']),
  he(tr('Таксист'),'adult',[tr('Машину на зупинці лишив, тож хутенько.')],[tr('Квас холодний? Бо в машині як у печі.'),'kvass']),
  she(tr('Абітурієнтка'),'young',[tr('Несу документи до приймальної комісії.')]),
  he(tr('Металург'),'adult',[tr('Щойно зі зміни на «Запоріжсталі».')],[tr('Квасу. Біля печі сьогодні гаряче.'),'kvass']),
  he(tr('Дачник'),'old',[tr('Їду на дачу, а там магазину немає.')],[tr('Пиріжки в дорогу загорніть.'),'pie']),
  she(tr('Бібліотекарка'),'adult',[tr('Вийшла подихати, у читальні душно.')]),
  he(tr('Рибалка'),'old',[tr('На Хортиці сьогодні не клює.')]),
  he(tr('Двірник'),'adult',[tr('Увесь двір обійшов, тепер можна й перепочити.')]),
  she(tr('Бабуся'),'old',[tr('Порахуйте самі, я окуляри вдома лишила.')],[tr('Пиріжок для онука. Сьогоднішній?'),'pie']),
  he(tr('Кур’єр'),'young',[tr('Ще три адреси, тому поспішаю.')],[tr('Шаурму загорніть, з’їм дорогою.'),'shawarma']),
  she(tr('Продавчиня'),'adult',[tr('Я із сусіднього кіоска, мене підмінили.')]),
  he(tr('Водій тролейбуса'),'adult',[tr('До рейсу сім хвилин.')],[tr('Каву, і знову за кермо.'),'coffee']),
  she(tr('Студентка'),'young',[tr('Останній іспит здала!')]),
  he(tr('Пенсіонер'),'old',[tr('З поліклініки йду, тиск міряли.')]),
  she(tr('Пасажирка'),'adult',[tr('Якщо можна, швидко, бо мій тролейбус іде.')]),
  he(tr('Лікар'),'adult',[tr('Вискочив між обходами.')],[tr('Каву міцну, якщо можна.'),'coffee']),
  she(tr('Молода мама'),'young',[tr('Малий заснув у бабусі, маю хвилинку.')])
]
export interface Guest{id:number;name:string;woman:boolean;age:Age;line:string;order:Food[];got:boolean[];wait:number;patience:number;place:number;look:number}
export interface Burner{food:Food;t:number;state:'cook'|'ready'|'burnt'}
export type KioskEvent='arrive'|'serve'|'part'|'leave'|'wrong'|'full'|'busy'|'ready'|'burn'|'take'|'done'
export const places=3,trayRoom=4
const step=1/60

export class Kiosk{
  day:Day
  elapsed=0
  queue:(Guest|undefined)[]=Array(places).fill(undefined)
  burners:Burner[]=[]
  tray:Food[]=[]
  served=0
  lost=0
  burnt=0
  sales=0
  tips=0
  // Sum of the mood left over each served guest, 0..1.
  mood=0
  finished=false
  private rest=0
  private plan:Guest[]
  private times:number[]
  private events:KioskEvent[]=[]
  constructor(day:Day){
    this.day=day
    const r=random(day.seed),bag=day.foods.flatMap(f=>Array<Food>(day.likes[f]??1).fill(f))
    // Warm up the generator: small seeds start with similar numbers.
    for(let i=0;i<8;i++)r()
    const n0=Math.floor(r()*people.length),l0=Math.floor(r()*12)
    let t=1.2
    this.times=[];this.plan=[]
    for(let i=0;i<day.guests;i++){
      const share=day.guests>1?i/(day.guests-1):0
      const order=Array.from({length:i<2?1:1+Math.floor(r()*day.most)},()=>bag[Math.floor(r()*bag.length)])
      // Two shawarmas in one order would hold both grills.
      const kept=order.filter((f,k)=>f!=='shawarma'||order.indexOf(f)===k)
      const {name,woman,age,says}=people[(n0+i*5)%people.length],fits=says.filter(([,f])=>!f||kept.includes(f))
      this.plan.push({id:i,name,woman,age,line:fits[(l0+i)%fits.length][0],order:kept,got:kept.map(()=>false),wait:0,
        patience:day.patience+4*(kept.length-1),place:-1,look:Math.floor(r()*1e6)})
      this.times.push(t)
      t+=(day.every[0]+(day.every[1]-day.every[0])*share)*(.8+.4*r())
    }
  }
  get gone(){return this.served+this.lost}
  get left(){return this.day.guests-this.gone}
  frame(dt:number):KioskEvent[]{
    this.rest+=Math.min(dt,.25)
    while(this.rest>=step-1e-9&&!this.finished){this.rest-=step;this.tick()}
    const out=this.events
    this.events=[]
    return out
  }
  private tick(){
    this.elapsed+=step
    // A full window keeps the rest of the queue waiting outside, patiently.
    while(this.plan.length&&this.elapsed>=this.times[0]){
      const free=this.queue.indexOf(undefined)
      if(free<0)break
      const g=this.plan.shift()!
      this.times.shift()
      g.place=free;this.queue[free]=g;this.events.push('arrive')
    }
    for(const [i,g] of this.queue.entries())if(g){
      g.wait+=step
      if(g.wait>=g.patience){this.queue[i]=undefined;this.lost++;this.events.push('leave')}
    }
    for(const b of this.burners){
      const dish=menu[b.food]
      b.t+=step
      if(b.state==='cook'&&b.t>=dish.time){
        // Quick food goes straight to the tray when there is room.
        if(!dish.burns&&this.tray.length<trayRoom){this.tray.push(b.food);b.t=-1;continue}
        b.state='ready';this.events.push('ready')
      }
      if(b.state==='ready'&&!dish.burns&&this.tray.length<trayRoom){this.tray.push(b.food);b.t=-1}
      if(b.state==='ready'&&dish.burns&&b.t>=dish.time+dish.burns){b.state='burnt';this.burnt++;this.events.push('burn')}
    }
    this.burners=this.burners.filter(b=>b.t>=0)
    if(this.gone>=this.day.guests){this.finished=true;this.events.push('done')}
  }
  // One button per food: start it, or take the finished one off the grill.
  cook(food:Food){
    if(this.finished||!this.day.foods.includes(food))return
    const own=this.burners.filter(b=>b.food===food),ready=own.find(b=>b.state==='burnt')??own.find(b=>b.state==='ready'&&menu[food].burns)
    if(ready){
      if(ready.state==='ready'){
        if(this.tray.length>=trayRoom)return this.say('full')
        this.tray.push(food)
      }
      this.burners.splice(this.burners.indexOf(ready),1)
      return this.say('take')
    }
    if(own.length>=menu[food].slots)return this.say('busy')
    this.burners.push({food,t:0,state:'cook'})
  }
  // Hand a guest everything on the tray that they still wait for.
  serve(place:number){
    const g=this.queue[place]
    if(!g||this.finished)return
    let given=0
    g.order.forEach((f,i)=>{
      const at=this.tray.indexOf(f)
      if(g.got[i]||at<0)return
      this.tray.splice(at,1);g.got[i]=true;given++
    })
    if(!given)return this.say('wrong')
    if(g.got.some(v=>!v))return this.say('part')
    const sum=g.order.reduce((s,f)=>s+menu[f].price,0),mood=1-g.wait/g.patience
    this.sales+=sum;this.mood+=mood
    if(mood>.5)this.tips+=Math.max(1,Math.round(sum*.1*(mood>.75?1.5:1)))
    this.served++;this.queue[place]=undefined
    this.say('serve')
  }
  // Space and pad A on the counter: the guest who has waited the longest and
  // can get something now.
  get nextGuest(){
    let best=-1,wait=-1
    this.queue.forEach((g,i)=>{if(g&&g.wait>wait&&g.order.some((f,k)=>!g.got[k]&&this.tray.includes(f))){best=i;wait=g.wait}})
    return best
  }
  // What the counter should do now, for the strip above it.
  get todo():string{
    const ready=this.queue[this.nextGuest]
    if(ready)return tr('Віддайте замовлення: ')+ready.name.toLowerCase()
    const waiting=this.queue.filter(g=>!!g).sort((a,b)=>b.wait-a.wait)
    if(!waiting.length)return tr('Зараз хтось підійде')
    const stock:Food[]=[...this.tray]
    for(const b of this.burners){
      if(b.state!=='cook'&&menu[b.food].burns)return b.state==='burnt'?tr('Приберіть згоріле з гриля'):tr('Зніміть шаурму з гриля')
      stock.push(b.food)
    }
    for(const g of waiting)for(const [i,f] of g.order.entries()){
      if(g.got[i])continue
      const at=stock.indexOf(f)
      if(at<0)return tr('Приготуйте: ')+menu[f].short
      stock.splice(at,1)
    }
    return tr('Готується, хвилинку')
  }
  drop(i:number){this.tray.splice(i,1)}
  private say(e:KioskEvent){this.events.push(e)}
  result():Result{
    const mood=this.served?this.mood/this.served:0,all=this.finished&&this.served>=this.day.need
    return {met:[all,all&&!this.lost,all&&!this.burnt&&mood>=.5],
      rows:[[tr('Обслужено'),this.served+tr(' з ')+this.day.guests],[tr('Каса'),this.sales+tr(' грн')],[tr('Чайові'),this.tips+tr(' грн')],[tr('Спалено'),String(this.burnt)],[tr('Час'),clock(this.elapsed)]]}
  }
}
