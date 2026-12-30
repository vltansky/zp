import type {DriveItem} from '../driveMenu.ts'
import {tr} from '../i18n.ts'
import type {Player} from '../motion.ts'
import {driveAt} from '../restaurantCourt.ts'
import type {Deed} from './index.ts'
import {buy,left} from './wallet.ts'

type Driver=Pick<Player,'drive'|'x'|'z'|'speed'|'side'|'pep'>&{ride?:Player['ride'];trip?:Player['trip']}
const speaker=driveAt(6.5,0),menu=driveAt(11.7,0)
function station(p:Driver){
  if(!p.drive||p.ride||p.trip||p.pep>0||Math.abs(p.x+404)>15||Math.abs(p.z+952)>16||Math.hypot(p.speed,p.side)>.65)return
  // Stop on the lane side of the wall, clear of the footpath at the entrance.
  const near=(x:number,z:number,r:number)=>Math.hypot(p.x-x,p.z-z)<r
  if(near(-405.35,-946.32,3.45))return 'pickup'
  if(near(...speaker,3.1)||near(...menu,3.1)||near(-401.9,-956.3,2.9))return 'order'
}

export class DriveOrder{
  private pending?:DriveItem
  private readonly toast:(message:string)=>void
  private readonly open:(choose:(item:DriveItem)=>void)=>void
  constructor(toast:(message:string)=>void,open:(choose:(item:DriveItem)=>void)=>void){
    this.toast=toast
    this.open=open
  }
  private enough(item:DriveItem){
    if(left()>=item.price)return true
    this.toast(tr('Бракує грошей. Виконайте завдання, щоб заробити гривні.'))
    return false
  }
  deed(p:Driver):Deed|undefined{
    // An unpaid ticket belongs to this visit only. Never persist it with the purse.
    if(this.pending&&(!p.drive||Math.hypot(p.x+404,p.z+952)>35))this.pending=undefined
    const at=station(p),ticket=this.pending
    if(at==='order'&&!ticket)return {first:true,label:tr('Меню МакДрайв'),use:()=>{
      if(station(p)!=='order'||this.pending)return
      this.open(item=>{
        if(station(p)!=='order'){this.toast(tr('Зупиніться біля меню МакДрайв'));return}
        if(this.pending||!this.enough(item))return
        this.pending=item
        this.toast(tr('Їдьте до вікна 2 у бік Соборного.'))
      })
    }}
    if(at!=='pickup'||!ticket)return
    return {first:true,label:tr('Оплатити й забрати')+' · '+ticket.price+tr(' грн'),use:()=>{
      // Recheck after the drive. Money may have been spent since the order.
      if(station(p)!=='pickup'||this.pending!==ticket)return
      this.pending=undefined
      if(!this.enough(ticket)||!buy(ticket.id,ticket.price,false))return
      p.pep=ticket.minutes*60
      this.toast(tr('Смачного! Швидша ходьба · ')+ticket.minutes+tr(' хв · Залишок ')+left()+tr(' грн'))
    }}
  }
}
