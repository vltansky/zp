import type {Hit} from './addressSearch.ts'
import type {Point,Place} from './types.ts'

export type Places=Partial<Record<'home'|'school'|'work',Pick<Hit,'label'|'detail'|'target'>>>
export type Stop={name:string;p:Point;action?:'eat'|'sip'}

export function itinerary(places:Places,school:Place,kiosk?:Point,terrace?:Point){
  const stops:Stop[]=[{name:places.school?'Школа':school.name,p:places.school?.target??school.p}]
  if(places.work)stops.push({name:'Робота',p:places.work.target})
  if(kiosk)stops.push({name:'Шаурма',p:kiosk,action:'eat'})
  if(terrace)stops.push({name:'«Думка»',p:terrace,action:'sip'})
  return stops
}

// Identity matters. An unrelated map pin at the same coordinates is a new trip.
export function firstTrip(map:{goal:Point|undefined},notify:(text:string)=>void){
  let stops:Stop[]=[],index=0
  function current(){
    const stop=stops[index]
    return stop&&map.goal===stop.p?stop:undefined
  }
  function advance(){
    const stop=current()
    if(!stop)return
    map.goal=stops[++index]?.p
    notify((stop.action==='eat'?'Смачного!':stop.action==='sip'?'Будьмо!':'✓ '+stop.name)+
      (map.goal?'  →  '+stops[index].name:'  ·  Маршрут пройдено!'))
  }
  return {
    start(route:Stop[]){stops=route;index=0;map.goal=stops[0]?.p},
    current,
    visit(arrived:boolean,metres:number){
      const stop=current()
      if(stop&&!stop.action&&(arrived||metres<35))advance()
    },
    eat(near:boolean){
      if(!near||current()?.action!=='eat')return false
      advance()
      return true
    },
    sip(venue?:string){if(venue==='Думка'&&current()?.action==='sip')advance()},
    label(near:boolean,seated:boolean,riding:boolean){
      const stop=current()
      if(!stop)return ''
      const next=!near||!stop.action?stop.name:riding?'Далі пішки':
        stop.action==='eat'?'Візьміть шаурму':seated?'Зробіть ковток':'Сядьте за столик'
      return (index+1)+'/'+stops.length+' · '+next
    }
  }
}
