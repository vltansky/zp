import {closeMark,keyCap} from './cardKeys.ts'
import type {Controls} from './control.ts'
import {icon} from './controlIcons.ts'
import {arrivals,findFriend,friendLink,readFriend} from './friendLink.ts'
import {gameUrl} from './gameUrl.ts'
import {shareFriend} from './friendShare.ts'
import {tr} from './i18n.ts'
import {occupied,spawnSlots} from './spawnSlots.ts'
import {telemetry} from './telemetry.ts'
import type {Point} from './types.ts'

// Inviting a friend to this player, not to a place. The link opens the sender's
// server and the game sets the friend down behind the sender. The relay knows
// nothing of it: both pages already hear where everybody is.
interface Body{x:number;z:number;yaw:number;model:number;nick?:string}
type Room={self():string;id():string|undefined;online():boolean;bodies:ReadonlyMap<string,Body>;display(name:string):string}

const beat=500
// A friend who is still loading the city gets this long before the page says so,
// and the link keeps working for a while after that.
const patient=5000,waits=10*60_000
const behind=9,shown=40_000

export function friendInvite(ui:Controls,room:Room){
  const used=(what:string)=>telemetry?.used('friend',what)
  const news=document.getElementById('news')
  const ask=document.createElement('button')
  ask.type='button';ask.id='roomFriend';ask.hidden=true
  ask.innerHTML=icon('people')+'<span>'+tr('Запросити друга до себе')+'</span>'+keyCap('KeyB',ui.touch)
  document.getElementById('roomTitle')?.after(ask)
  const came=arrivals()
  ask.onclick=async()=>{
    const url=friendLink(gameUrl,{peer:room.self(),room:room.id(),nick:ui.nick},ui.city)
    if(!url)return
    came.sent(performance.now(),room.bodies.keys())
    const how=await shareFriend(url,ui.touch)
    used('send-'+how)
    // On a phone the list would cover the card of the friend who comes.
    if(ui.touch&&how!=='cancel'&&!document.getElementById('roomList')?.hidden)document.getElementById('barRoom')?.click()
    if(how==='copied')ui.toast(tr('Посилання скопійовано. Друг з’явиться поруч із вами, де б ви не були.'),5000)
    else if(how==='failed')ui.toast(tr('Не вдалося скопіювати посилання. Спробуйте ще раз.'),4000)
  }

  const card=document.createElement('div')
  card.id='friendCard';card.className='newsCard';card.hidden=true
  card.setAttribute('role','status')
  news?.append(card)
  let gone=0
  const hide=()=>{card.hidden=true;gone=0}
  function show(title:string,note:string,action:string,run:()=>void,lasts=shown){
    card.innerHTML=icon('people')+'<span><b></b><small></small></span><button type="button" class="go">'+keyCap('KeyY',ui.touch)+action+'</button>'+
      '<button type="button" class="x" aria-label="'+tr('Закрити')+'">'+closeMark(ui.touch)+'</button>'
    card.querySelector('b')!.textContent=title
    card.querySelector('small')!.textContent=note
    card.querySelector<HTMLElement>('.go')!.onclick=()=>{hide();run()}
    card.querySelector<HTMLElement>('.x')!.onclick=hide
    card.hidden=false
    gone=lasts
  }
  // The city's own race: both get it, and so does everyone who wants to join.
  function race(peer:string,who:'host'|'guest'){
    const title=room.display(peer)+' '+tr('поруч із вами'),offer=ui.rally?.checkpoints
    if(!offer)return ui.toast(title,4000)
    used('race-offer-'+who)
    show(title,tr('Хто візьме більше точок за 5 хвилин?'),tr('Наввипередки'),()=>{
      used('race-'+who)
      ui.rally?.checkpoints?.use()
    })
  }

  let friend=readFriend(location.search),since=0,told=false
  if(friend){
    const url=new URL(location.href)
    url.searchParams.delete('friend');url.searchParams.delete('nick')
    history.replaceState(history.state,'',url)
    used('opened')
  }
  function land(peer:string){
    const at=room.bodies.get(peer)
    if(!at||!ui.arrive)return
    friend=undefined
    const spot=(b:Body):Point=>[b.x-Math.sin(b.yaw)*behind,b.z+Math.cos(b.yaw)*behind]
    ui.arrive(spot(at),tr('Ви поруч із другом')+' · '+room.display(peer),()=>{
      const p=ui.player,now=room.bodies.get(peer)
      used(now?'landed':'landed-late')
      if(!now)return
      const others=[...room.bodies.values()]
      // In the same lane behind a friend in a car. On foot, or beside a friend on
      // foot, the ordinary arrival has already found a place.
      const bay=p.drive&&now.model>=0?spawnSlots(p,now).slice(1).find(s=>!occupied(s,others)):undefined
      if(bay){
        Object.assign(p,{x:bay.x,z:bay.z,yaw:bay.yaw,speed:0})
        p.y=p.world.ground(bay.x,bay.z,p.y,true)
      }else if(!p.drive)p.yaw=Math.atan2(now.x-p.x,p.z-now.z)
      ui.atlas.goal=Math.hypot(now.x-p.x,now.z-p.z)>60?[now.x,now.z]:undefined
      race(peer,'guest')
    })
  }
  const held=()=>document.hidden||!!document.querySelector('body>#loading,dialog[open]')
  function seek(now:number){
    if(!friend||!room.online())return
    since||=now
    const peer=findFriend(friend,room.id(),[...room.bodies].map(([peer,{nick}])=>({peer,nick})))
    if(peer){
      if(!told)return land(peer)
      // They have been playing for a while, so they decide when to go.
      if(!card.hidden)return
      friend=undefined
      used('found-late')
      show(room.display(peer),tr('Друг уже в місті'),tr('До друга'),()=>land(peer))
    }else if(!told&&now-since>patient){
      told=true
      used('not-here')
      ui.toast(tr('Друга ще немає в місті. Щойно він з’явиться, тут буде кнопка.'),6000)
    }else if(now-since>waits)friend=undefined
  }
  setInterval(()=>{
    const now=performance.now()
    ask.hidden=!room.online()
    if(held())return
    if(!card.hidden&&card.checkVisibility({visibilityProperty:true})&&(gone-=beat)<=0)hide()
    seek(now)
    const p=ui.player
    const peer=came.step(now,[...room.bodies].map(([peer,b])=>({peer,far:Math.hypot(b.x-p.x,b.z-p.z)})))
    if(peer&&!friend){used('met');race(peer,'host')}
  },beat)
}
