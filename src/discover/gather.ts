import {album} from '../album.ts'
import {arrivalSpot} from '../arrivalSpot.ts'
import {bestTime} from '../bestTime.ts'
import {icon} from '../controlIcons.ts'
import {locale,tr} from '../i18n.ts'
import {duration} from '../itinerary.ts'
import {telemetry} from '../telemetry.ts'
import type {Player} from '../motion.ts'
import type {Point} from '../types.ts'
import type {Atlas} from '../map.ts'
import {challenges} from './challenges.ts'
import {discoveries} from './places.ts'
import {called,marked,nextStart,ring,starter} from './joint.ts'

interface Host{
  player:Player
  atlas:Atlas
  toast(s:string,ms?:number):void
  race?:(route:{id:string;from:Point;to:Point;drive:boolean;title:string;wait?:boolean})=>void
  begin?:(route:{id:string;to:Point;drive:boolean;title:string})=>void
  invite?:(p:Point)=>void
}
type Page=(title:string,eyebrow:string,body:string,back?:()=>void)=>void
// A route may also end at a place that only the camera hunt knows.
const place=(id:string)=>[...discoveries,...album].find(d=>d.id===id)!

// The shared start: a line on the map and one quiet card. Nobody is moved or
// signed up. Who stands at the start when the clock strikes, goes.
export function gathering(ui:Host,dlg:HTMLDialogElement,page:Page,busy:()=>boolean,changed:()=>void,call:(eyebrow:string,title:string)=>void){
  const p=ui.player,follow=starter(),spots=new Map<number,Point>()
  let next=nextStart(Date.now(),challenges.length),since=0,near=false,announced=0
  const route=(i=next.index)=>challenges[i]
  // Its own record: these runs start anywhere in the ring, not on the line.
  const run=(i=next.index)=>{
    const c=route(i)
    return {id:'joint-'+c.id,from:place(c.from).at[0],to:place(c.to).at.at(-1)!,drive:c.drive,title:c.title}
  }
  function spot(i=next.index){
    let at=spots.get(i)
    if(!at){
      const from=run(i).from,s=arrivalSpot(p.world,from,route(i).drive)
      spots.set(i,at=s?[s.x,s.z]:from)
    }
    return at
  }
  const hour=()=>new Date(next.at).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})
  function open(back?:()=>void){
    const c=route(),best=bestTime(run().id)
    telemetry?.used('open','joint')
    page(c.title,tr('Спільний старт о ')+hour(),'<p>'+c.why+'</p><p>'+
      (c.drive?tr('Станьте на старт у машині. Годинник запуститься сам для всіх, хто там стоїть.'):tr('Станьте на старт пішки. Годинник запуститься сам для всіх, хто там стоїть.'))+' '+
      tr('Старт є щопівгодини, щоразу інший маршрут.')+(best===undefined?'':tr(' · рекорд ')+duration(best))+'</p>'+
      '<div class="acts"><button type="button" class="line">'+icon(c.drive?'car':'walk')+tr('Стати на старт')+'</button><button type="button" class="way">'+icon('turn')+tr('Показати дорогу')+'</button><button type="button" class="ask">'+icon('people')+tr('Запросити друзів')+'</button></div>',back)
    const on=(s:string,f:()=>void)=>{dlg.querySelector<HTMLButtonElement>(s)!.onclick=()=>{dlg.close();f()}}
    on('.line',()=>ui.race?.({...run(),wait:true}))
    on('.way',()=>{ui.atlas.goal=spot();ui.atlas.render()})
    on('.ask',()=>ui.invite?.(spot()))
  }
  return {
    open,
    get hour(){return hour()},
    get title(){return route().title},
    /** The place to mark on the maps now, and what to write there. */
    at:(id:string)=>near&&route().from===id?tr('старт о ')+hour():undefined,
    is:(id:string)=>route().id===id,
    frame(dt:number,hints:boolean){
      since+=dt
      if(since<.25)return
      since=0
      const now=Date.now(),i=next.index,plan=nextStart(now,challenges.length)
      const ready=p.drive===route(i).drive&&!p.trip&&!p.craft?.active&&!ui.atlas.timed&&!busy()
      const turn=follow.step(now,plan,spot(i),p.x,p.z,ready)
      if(turn==='there')ui.toast(tr('Ви на старті')+' · '+hour()+' · '+route().title,4000)
      else if(turn==='count')ui.toast(tr('Старт за кілька секунд'),6000)
      else if(turn==='go'){
        const others=(ui.atlas.people?.()??[]).filter(m=>Math.hypot(m.x-p.x,m.z-p.z)<ring*2).length
        ui.begin?.(run(i))
        if(others)ui.toast(tr('Старт! Гравців поруч: ')+others,3000)
      }
      next=plan
      const mark=plan.at-now<marked
      if(mark!==near){near=mark;changed()}
      if(hints&&announced!==plan.at&&plan.at-now<called&&!ui.atlas.timed&&!busy()&&!document.body.classList.contains('learning')){
        announced=plan.at
        call(tr('Спільний старт о ')+hour(),route().title)
      }
    }
  }
}
