import {tr} from '../i18n.ts'
import {myruStart as block} from './drive.ts'
import type {Point} from '../types.ts'
import type {Mission,Result} from './types.ts'

// Carriageway centrelines from city.json. Start each loop midway along
// Sobornyi so there is room to line up and brake before the first turn.
export const races:readonly Mission[]=[
  {id:'race-1',kind:'race',level:0,title:tr('Спринт на Соборному'),who:tr('Оленка'),place:tr('Спринт · 1,3 км'),pay:200,
    intro:[tr('Три суперники залишили свої тіні на трасі. Їдь крізь них сміливо. Пройди всі ворота й випереди хоча б одну тінь.')],
    win:tr('Перший подіум! Тепер спробуй утримати темп у поворотах.'),lose:tr('Додай нітро на прямій. Кожні ворота поповнюють запас.')},
  {id:'race-2',kind:'race',level:1,title:tr('Квартал Миру'),who:tr('Оленка'),place:tr('Кільце · 2 × 790 м'),pay:350,
    intro:[tr('Два кола вулицями Гончаренка, Жаботинського й Миру. Гальмуй перед поворотом, а нітро бережи для виходу.')],
    win:tr('Є подіум! Лишився фінал під дощем.'),lose:tr('Пригальмуй ще до воріт зі стрілкою. Друге коло вже знайоме.')},
  {id:'race-3',kind:'race',level:2,title:tr('Вечірній фінал'),who:tr('Оленка'),place:tr('Дощ · 2 × 2,06 км'),pay:500,
    intro:[tr('Останні два кола вулицею Незалежної України. Мокрий асфальт пробачає менше. Щоб здобути кубок, фінішуй першим.')],
    win:tr('Кубок Запоріжжя твій!'),lose:tr('На мокрій дорозі вмикай нітро, коли вирівняєш кермо.')}
]
interface Course{path:Point[];laps:number;pace:number;gold:number;hour:number;weather:string}
const avenue:Point=[457,-178]
export const courses:Course[]=[
  {path:[[510,-116],[730,61],[995,272],[1344,557],[1519,698]],laps:1,pace:34,gold:38,hour:14,weather:'Clear'},
  {path:[block,[995,272],[826,474],[724,391],[888,187],block],laps:2,pace:17,gold:92,hour:18,weather:'Clear'},
  {path:[avenue,[103,-467],[169,-548],[224,-557],[384,-566],[599,-388],[899,-145],[737,52],avenue],laps:2,pace:18.5,gold:204,hour:20,weather:'Rain'}
]
export const time=(seconds:number)=>{
  const s=Math.round(seconds*100)/100
  return Math.floor(s/60)+':'+(s%60).toFixed(2).padStart(5,'0')
}
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
export function gates(course:Course){
  const points:Point[]=[course.path[0]]
  for(let lap=0;lap<course.laps;lap++){
    for(const [x,z] of course.path.slice(1)){
      const [a,b]=points.at(-1)!,n=Math.ceil(Math.hypot(x-a,z-b)/105)
      for(let i=1;i<=n;i++)points.push([a+(x-a)*i/n,b+(z-b)*i/n])
    }
  }
  let distance=0
  return points.slice(1).map(([x,z],i)=>{
    const [a,b]=points[i],len=Math.hypot(x-a,z-b),u=(x-a)/len,v=(z-b)/len
    const [c,d]=points[i+2]??[x+u,z+v],turn=Math.atan2(u*(d-z)-v*(c-x),u*(c-x)+v*(d-z))
    distance+=len
    return {a,b,x,z,len,u,v,distance,turn,yaw:Math.atan2(u,-v)}
  })
}
export class Race{
  course:Course
  gates:ReturnType<typeof gates>
  rivals=[5,10,5]
  speeds=[0,0,0]
  elapsed=-3
  passed=0
  progress=0
  lapTimes:number[]=[]
  private split=0
  constructor(level:number){
    this.course=courses[level]
    this.gates=gates(this.course)
  }
  get gate(){return this.gates[this.passed]}
  get total(){return this.gates.at(-1)!.distance}
  get perLap(){return this.gates.length/this.course.laps}
  get place(){return 1+this.rivals.filter(d=>d>this.progress||d>=this.total).length}
  get limit(){return this.course.gold*2}
  frame(dt:number,x:number,z:number){
    this.elapsed+=dt
    if(this.elapsed<=0)return
    dt=Math.min(dt,this.elapsed)
    for(let i=0;i<3;i++){
      const d=this.rivals[i],next=this.gates.find(g=>g.distance>d&&Math.abs(g.turn)>.5)
      // Brake down to corner speed, accelerate out again.
      const cap=next?Math.sqrt(8**2+18*(next.distance-d)):Infinity
      const pace=this.course.pace*[1,.81,.66][i]
      this.speeds[i]=Math.min(cap,pace,this.speeds[i]+dt*(8-i))
      this.rivals[i]+=this.speeds[i]*dt
    }
    const g=this.gate,dx=x-g.a,dz=z-g.b
    const along=dx*g.u+dz*g.v
    this.progress=g.distance-g.len+g.len*clamp(along/g.len)
    if(Math.hypot(x-g.x,z-g.z)<=7){
      this.passed++
      this.progress=g.distance
      if(this.passed%this.perLap===0){
        this.lapTimes.push(this.elapsed-this.split)
        this.split=this.elapsed
      }
    }
  }
  result():Result{
    const finish=!this.gate&&this.elapsed<=this.limit,win=finish&&this.place===1
    const final=this.course===courses.at(-1)
    return {seconds:finish?this.elapsed:undefined,met:[final?win:finish&&this.place<=3,final?win&&this.elapsed<=this.course.gold+20:win,finish&&this.elapsed<=this.course.gold],
      rows:[[tr('Місце'),finish?this.place+' / 4':tr('Не фінішували')],[tr('Час'),time(Math.max(0,this.elapsed))],[tr('Ворота'),this.passed+' / '+this.gates.length],
        ...this.lapTimes.map((t,i):[string,string]=>[tr('Коло ')+(i+1),time(t)])]}
  }
}
