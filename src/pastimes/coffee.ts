import type {Controls} from '../control.ts'
import {key,size,type World} from '../geography.ts'
import {tr} from '../i18n.ts'
import {kioskSetting} from '../kiosk.ts'
import {kioskType,type KioskType} from '../kioskTypes.ts'
import {kioskSize} from '../mapDetail.ts'
import type {Player} from '../motion.ts'
import type {Deed} from './index.ts'
import {afoot} from './solid.ts'
import {buy,left} from './wallet.ts'
import {coffee} from './wares.ts'

const sells=new Set<KioskType>(['coffee','shawarma','grocery'])
type Stall={x:number;z:number;reach:number}
export function stalls(w:World,x:number,z:number,reach=40){
  const found:Stall[]=[],i=Math.floor(x/size),j=Math.floor(z/size)
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    const cell=w.cells.get(key(a,b))
    for(const r of cell?.covers??[]){
      if(r.kind!=='kiosk'||Math.hypot(r.p[0][0]-x,r.p[0][1]-z)>reach||!sells.has(kioskType(r,kioskSetting(w,cell!,r))))continue
      const {width,depth}=kioskSize(r)
      found.push({x:r.p[0][0],z:r.p[0][1],reach:Math.hypot(width,depth)/2+1})
    }
  }
  return found
}
/** Coffee from a street kiosk: a quicker step for a few minutes. */
export class Coffee{
  private near:Stall[]=[]
  private readonly ui:Controls
  constructor(ui:Controls){this.ui=ui}
  survey(w:World,x:number,z:number){this.near=stalls(w,x,z)}
  deed(p:Player):Deed|undefined{
    // One cup at a time. Without a coin in the pocket the kiosk stays silent.
    if(p.pep>0||!this.near.length||!afoot(p)||left()<coffee.price)return
    if(!this.near.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<s.reach))return
    return {label:tr('Кава · ')+coffee.price+tr(' грн'),first:true,use:()=>{
      if(!buy('coffee',coffee.price,false))return
      p.pep=coffee.minutes*60
      this.ui.toast(tr('Гаряча кава! Наступні ')+coffee.minutes+tr(' хвилини крок швидший · Лишилося ')+left()+tr(' грн'),3600)
    }}
  }
  frame(dt:number){
    const p=this.ui.player
    if(p.pep>0)p.pep=Math.max(0,p.pep-dt)
  }
}
