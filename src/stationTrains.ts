import {closeMark,keyCap,type CardKey} from './cardKeys.ts'
import {tr} from './i18n.ts'
import type {Player} from './motion.ts'
import {telemetry} from './telemetry.ts'
import {byTrain,reachable,town,townName,trainTo,type TownId} from './towns.ts'
import type {City} from './types.ts'

interface Panel {player:Player;talk?:{readonly offer:string|undefined;readonly card?:{note:string;title:string;go:string};readonly wide?:boolean;use():void};toast(text:string,ms?:number):void;release():void}
const reach=70
const digits:CardKey[]=['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6']

/** Trains from the railway station. The ride itself is a page load, see towns.ts. */
export function stationTrains(ui:Panel,city:City,calm:boolean,busy:()=>boolean){
  const p=ui.player,talk=ui.talk,station=city.places.find(place=>place.id==='station')
  const towns:(TownId|undefined)[]=reachable().filter(id=>id!==town)
  if(town)towns.unshift(undefined)
  let veil:HTMLElement|undefined,board:HTMLElement|undefined,watch=0,leaving=0
  const at=(q:readonly number[])=>Math.hypot(p.x-q[0],p.z-q[1])<reach
  const near=()=>!!station&&towns.length>0&&!leaving&&!p.drive&&!p.trip&&!p.craft?.active&&!p.seat&&!p.inClub&&!busy()&&(at(station.p)||at(station.target))
  const dark=(from:number,to:number,seconds:number)=>{
    if(!veil){
      veil=document.createElement('div')
      veil.id='trainDark'
      document.body.append(veil)
    }
    veil.style.cssText=`position:fixed;inset:0;z-index:999;background:#07090c;pointer-events:none;opacity:${from}`
    veil.getBoundingClientRect()
    veil.style.transition=`opacity ${seconds}s ease`
    veil.style.opacity=String(to)
  }
  const close=()=>{clearInterval(watch);board?.remove();board=undefined}
  const leave=(id:TownId|undefined)=>{
    close()
    ui.release()
    telemetry?.used('travel','train-'+(id??'home'))
    dark(0,1,calm?.3:.9)
    leaving=window.setTimeout(()=>location.assign(trainTo(id,location.href)),calm?350:950)
  }
  const open=()=>{
    if(board){close();return}
    const touch=document.body.classList.contains('touchUi')
    board=document.createElement('section')
    board.id='trains'
    board.setAttribute('aria-label',tr('Потяги'))
    const title=document.createElement('b'),cross=document.createElement('button')
    title.textContent=tr('Потяги')
    cross.type='button';cross.className='x';cross.innerHTML=closeMark(touch);cross.onclick=close
    cross.setAttribute('aria-label',tr('Закрити'))
    board.append(title,cross)
    for(const [i,id] of towns.entries()){
      const row=document.createElement('button')
      row.type='button';row.className='ride'
      row.textContent=townName(id)
      if(i<digits.length)row.insertAdjacentHTML('beforeend',keyCap(digits[i],touch))
      row.onclick=()=>leave(id)
      board.append(row)
    }
    document.getElementById('ui')!.append(board)
    telemetry?.used('open','trains')
    watch=window.setInterval(()=>{if(!near())close()},400)
  }
  // Back to this town with the browser's own button.
  addEventListener('pageshow',e=>{if(e.persisted){leaving=0;veil?.remove();veil=undefined}})
  // The same key talks to people and opens the portal, and both go first.
  ui.talk={
    get offer(){return talk?.offer??(near()&&!board?tr('Потяги до інших міст'):undefined)},
    get card(){return talk?.offer?talk.card:undefined},
    get wide(){return !talk?.offer},
    use(){if(talk?.offer)talk.use();else if(near())open()}
  }
  return {
    /** The town is on screen: the passenger steps out at the station. */
    reveal(){
      if(!byTrain)return
      dark(1,0,1.1)
      setTimeout(()=>{if(!leaving){veil?.remove();veil=undefined}},1300)
      telemetry?.used('travel','train-arrival-'+(town??'home'))
      ui.toast(townName(town),4200)
    }
  }
}
