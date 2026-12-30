import {tr,english} from './i18n.ts'
import {doorAhead,type Doorway} from './doorways.ts'
import {catSpot,roomAt,roomBehind,type Room} from './indoors/plan.ts'
import {bark,buzz,murmur,purr,rap,rattle,unlock} from './doorSound.ts'
import {sound} from './radio.ts'
import {winter} from './season.ts'
import {telemetry} from './telemetry.ts'
import type {Scene} from 'three'
import type {Controls} from './control.ts'
import type {World} from './geography.ts'
import type {District} from './stream.ts'
import type {Answer} from './doorTalk.ts'

// Doors answer a push of E: a buzzer rings a neighbour, a private house gets
// a knock, a shop is open or says why not. Lines and rooms load on the first
// try, so a player who only drives never downloads them.
type Talk=typeof import('./doorTalk.ts')
type Rooms=ReturnType<typeof import('./indoors/scene.ts').indoorScene>
type Stage=
  |{name:'ring'|'ask'|'reply'|'unlocked';door:Doorway;answer:Answer;left:number}
  |{name:'knock';door:Doorway;left:number;reply:string}
const quote=(s:string)=>english?'“'+s+'”':'«'+s+'»'
export function doorPlay(ui:Controls,scene:Scene,world:World,district:District,light:()=>number){
  let talk:Talk|undefined,rooms:Rooms|undefined,loading:Promise<void>|undefined
  let ahead:Doorway|undefined,stage:Stage|undefined,shown:Room|undefined,wait=0,flat=1
  let spot:'cat'|'counter'|undefined
  const rings=new WeakMap<Doorway,number>()
  const shade=document.createElement('div')
  shade.style.cssText='position:fixed;inset:0;background:#0b0c0e;opacity:0;pointer-events:none;z-index:1'
  document.body.append(shade)
  const blink=()=>shade.animate([{opacity:1},{opacity:1,offset:.25},{opacity:0}],{duration:520,easing:'ease-out'})
  const load=()=>loading??=Promise.all([import('./doorTalk.ts'),import('./indoors/scene.ts')]).then(([t,s])=>{talk=t;rooms=s.indoorScene(scene)})
    .catch(error=>{loading=undefined;console.error('doors',error);telemetry?.fault('doors',error)})
  const room=(door:Doorway)=>roomAt(door,(x,z)=>world.height(x,z),(x,z,r)=>world.wall(x,z,r))
  const count=(door:Doorway)=>{const n=rings.get(door)??0;rings.set(door,n+1);return n}
  const outdoors=()=>{
    const p=ui.player
    return !p.drive&&!p.trip&&!p.ride&&!p.seat&&!p.swim&&!p.passage&&!p.roof&&!p.inClub&&!p.belowStreet&&!p.vault&&!p.grip&&!p.byCar&&
      !p.craft?.active&&!ui.operator&&!ui.photo.active&&!document.body.classList.contains('gaming')
  }
  // Another door of the same frontage may be too shallow for a room.
  const shopBehind=(door:Doorway)=>door.kind==='shop'&&roomBehind(door)?room(door):undefined
  function walkIn(door:Doorway){
    const place=room(door),{player}=ui
    if(!place||!rooms||!player.enterRoom(place))return
    stage=undefined
    rooms.open(place,light(),flat);shown=place
    blink();ui.release();ui.mode()
    telemetry?.used('door',place.kind)
    if(place.title)ui.toast(place.title)
  }
  function push(door:Doorway){
    if(!talk)return
    const {audio}=ui,muted=sound.muted,hour=ui.sky.hour
    if(door.kind==='stair'){
      const answer=talk.ring(door,count(door),hour,winter,!!room(door))
      flat=answer.flat
      buzz(audio,muted)
      stage={name:'ring',door,answer,left:2.2}
      ui.toast(tr('Квартира ')+answer.flat+tr(' · дзвінок…'),2200)
      telemetry?.used('door','buzzer')
    }else if(door.kind==='home'){
      const answer=talk.knock(door,count(door),hour,winter)
      rap(audio,muted)
      if(answer.dog)bark(audio,muted)
      stage={name:'knock',door,left:1.7,reply:answer.voice?quote(answer.reply):answer.reply}
      telemetry?.used('door','knock')
    }else if(shopBehind(door)&&!talk.shopShut(door,hour)){
      walkIn(door)
    }else{
      rattle(audio,muted)
      ui.toast(talk.locked(door,hour),3200)
      telemetry?.used('door','locked')
    }
  }
  function advance(dt:number){
    const now=stage
    if(!now||(now.left-=dt)>0)return
    stage=undefined
    if(now.name==='knock'){ui.toast(now.reply,3400);return}
    const {answer,door}=now,{audio}=ui
    if(now.name==='ring'){
      if(!answer.hello){ui.toast(answer.reply);return}
      murmur(audio,sound.muted,answer,answer.hello)
      ui.toast(quote(answer.hello),6000)
      stage={name:'ask',door,answer,left:7}
    }else if(now.name==='ask')ui.toast(tr('Слухавку поклали'))
    else if(now.name==='reply'&&answer.opens){
      unlock(audio,sound.muted)
      stage={name:'unlocked',door,answer,left:14}
    }
  }
  function use(){
    if(ui.paused)return
    const {player}=ui
    if(shown&&player.room===shown){
      if(spot==='cat'){rooms?.stroke();purr(ui.audio,sound.muted);ui.toast(tr('Кіт муркоче'))}
      else if(spot==='counter'&&talk&&shown.kind!=='hall'){
        const line=talk.seller(shown.kind,count(shown.door))
        murmur(ui.audio,sound.muted,{pitch:shown.kind==='market'?190:215,pace:1.1},line)
        ui.toast(quote(line),3600)
      }
      return
    }
    if(stage?.name==='unlocked'){walkIn(stage.door);return}
    if(stage?.name==='ask'){
      const {door,answer}=stage
      murmur(ui.audio,sound.muted,answer,answer.reply)
      ui.toast(quote(answer.reply),3600)
      stage={name:'reply',door,answer,left:1.1}
      return
    }
    const door=ahead
    if(stage||!door)return
    if(talk)push(door)
    else void load().then(()=>{if(ahead===door&&!stage&&outdoors())push(door)})
  }
  const prompt=()=>{
    if(shown)return spot==='cat'?tr('Погладити кота'):spot==='counter'?tr('Спитати продавчиню'):undefined
    if(stage)return stage.name==='ask'?tr('Сказати «Свої!»'):stage.name==='unlocked'?tr('Увійти в під’їзд'):undefined
    if(!ahead)return
    if(ahead.kind==='stair')return tr('Подзвонити в домофон')
    if(ahead.kind==='home')return tr('Постукати')
    const shop=shopBehind(ahead)?.title
    return shop?tr('Відчинити · ')+shop:tr('Спробувати двері')
  }
  let offer:string|undefined
  return {
    get offer(){return offer},
    use,
    frame(dt:number){
      const p=ui.player
      if(shown&&p.room!==shown){
        shown=undefined;spot=undefined;rooms?.close();blink()
      }
      rooms?.frame(ui.paused?0:dt)
      if(ui.paused)return
      advance(dt)
      if((wait-=dt)>0)return
      wait=.12
      if(shown){
        const [a,e]=shown.at(p.x,p.z)
        // The view decides, so that turning away leaves E for the way out.
        const {door}=shown,inward=-Math.sin(p.yaw)*door.nx+Math.cos(p.yaw)*door.nz,across=Math.sin(p.yaw)*door.nz+Math.cos(p.yaw)*door.nx
        const da=catSpot.a-a,de=catSpot.e-e,far=Math.hypot(da,de)
        spot=shown.kind==='hall'?far<1.4&&da*across+de*inward>.6*far?'cat':undefined:e>shown.size.back-3.1&&inward>.5?'counter':undefined
      }else if(!outdoors()){ahead=stage=undefined}
      else{
        ahead=doorAhead(district.doors(),p)
        if(stage&&Math.hypot(stage.door.x-p.x,stage.door.z-p.z)>3.5){
          if(stage.name==='ask')ui.toast(tr('Слухавку поклали'))
          stage=undefined
        }
      }
      offer=prompt()
    }
  }
}
