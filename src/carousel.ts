import {code,type Rider} from './sharedRide.ts'
import {discAt,type Swing,type SwingSeat} from './swing.ts'

// Free chair numbers between passengers and craft in sharedRide. Both
// transports already validate these two counters in the range 0..999.
const riding=2200,pushing=2300,tau=Math.PI*2
export class Carousels {
  private guests=new Map<string,Swing>()
  private seen=new Map<string,number>()
  private target=''
  private serial=0
  private until=0

  push(name:string){
    this.target=name
    this.serial=(this.serial+1)%100
    this.until=performance.now()+700
  }
  fields(seat?:SwingSeat){
    if(seat&&seat.rig.kind!=='disc')return {}
    if(seat){
      const rig=seat.rig
      return {seat:riding+rig.seats.indexOf(seat),sip:Math.round((rig.angle/tau+1)*1000)%1000,
        cheer:Math.round(rig.velocity*100)+500}
    }
    if(this.target&&performance.now()<this.until){
      const id=code(this.target)
      return {seat:pushing+this.serial,sip:Math.floor(id/1000),cheer:id%1000}
    }
    return {}
  }
  receive(name:string,p:Rider,self:string,local?:SwingSeat){
    const {seat,sip,cheer}=p
    let disc:SwingSeat|undefined
    if(seat!==undefined&&sip!==undefined&&cheer!==undefined&&p.model===-1){
      if(seat>=pushing&&seat<pushing+100){
        // Several pose samples carry one push. Never replay it on the
        // next tick or let a distant player accelerate a different ride.
        const fresh=this.seen.get(name)!==seat
        this.seen.set(name,seat)
        if(fresh&&sip*1000+cheer===code(self)&&local?.rig.kind==='disc'){
          const {x,y,z}=local.rig.pivot
          if(Math.hypot(p.x-x,p.z-z)<3.5&&Math.abs(p.y-y)<1.5)local.rig.boost()
        }
      }else if(seat>=riding&&seat<riding+16&&Math.abs(cheer-500)<=400){
        const angle=sip*tau/1000
        disc=discAt(p,seat-riding,angle)
        if(disc&&disc.rig!==local?.rig){
          disc.rig.follow(name,angle,(cheer-500)/100)
          p.carousel=disc
        }
      }
    }
    const old=this.guests.get(name)
    if(old&&old!==p.carousel?.rig)this.release(name,old)
    if(p.carousel)this.guests.set(name,p.carousel.rig)
  }
  private release(name:string,rig:Swing){
    if(rig.guest===name){rig.guest=undefined;rig.reset()}
    this.guests.delete(name)
  }
  leave(name:string){
    const rig=this.guests.get(name)
    if(rig)this.release(name,rig)
    this.seen.delete(name)
    if(this.target===name)this.target=''
  }
  clear(){
    for(const name of this.guests.keys())this.leave(name)
    this.seen.clear()
    this.target=''
  }
}
