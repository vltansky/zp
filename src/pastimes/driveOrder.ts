import {tr} from '../i18n.ts'
import type {Player} from '../motion.ts'
import {driveAt} from '../restaurantCourt.ts'
import type {Deed} from './index.ts'
import {buy,left} from './wallet.ts'

type Driver=Pick<Player,'drive'|'x'|'z'|'speed'|'side'|'pep'>&{ride?:Player['ride'];trip?:Player['trip']}
const speaker=driveAt(6.5,0),menu=driveAt(11.7,0)
const price=25
function station(p:Driver){
  if(!p.drive||p.ride||p.trip||p.pep>0||Math.abs(p.x+404)>15||Math.abs(p.z+952)>16||Math.hypot(p.speed,p.side)>.65)return
  // Stop on the lane side of the wall, clear of the footpath at the entrance.
  const near=(x:number,z:number,r:number)=>Math.hypot(p.x-x,p.z-z)<r
  if(near(-405.35,-946.32,3.45))return 'pickup'
  if(near(...speaker,3.1)||near(...menu,3.1)||near(-401.9,-956.3,2.9))return 'order'
}

export class DriveOrder{
  private pending=false
  private readonly toast:(message:string)=>void
  constructor(toast:(message:string)=>void){this.toast=toast}
  deed(p:Driver):Deed|undefined{
    // An unpaid ticket belongs to this visit only. Never persist it with the purse.
    if(this.pending&&(!p.drive||Math.hypot(p.x+404,p.z+952)>35))this.pending=false
    const at=station(p)
    if(!at||this.pending!==(at==='pickup'))return
    const label=at==='order'?tr('Замовити бургер'):tr('Оплатити й забрати')
    return {first:true,label:label+' · '+price+tr(' грн'),use:()=>{
      // The HUD updates more slowly than the car. Reject stale taps and key repeats.
      if(station(p)!==at||this.pending!==(at==='pickup'))return
      if(left()<price){
        this.toast(tr('Бракує грошей. Виконайте завдання, щоб заробити гривні.'))
        return
      }
      if(at==='order'){
        this.pending=true
        this.toast(tr('Бургер замовлено. Їдьте до вікна 2 у бік Соборного.'))
      }else if(buy('burger',price,false)){
        this.pending=false
        p.pep=300
        this.toast(tr('Смачного! 5 хвилин швидшої ходьби · Залишок ')+left()+tr(' грн'))
      }
    }}
  }
}
