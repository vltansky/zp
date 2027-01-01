import {tr} from '../i18n.ts'
import type {Player} from '../motion.ts'
import type {Place} from '../types.ts'
import {telemetry} from '../telemetry.ts'
import {gates,entry,self,visiting} from './gates.ts'
import {outward,ringAt,rings,spot,step} from './plan.ts'
import {safeUrl,travelUrl} from './protocol.ts'
import {water} from './water.ts'

interface Panel {player:Player;paused:boolean;talk?:{readonly offer:string|undefined;readonly card?:{note:string;title:string;go:string};use():void};toast(text:string,ms?:number):void;release():void}

const stand=spot(rings[entry],step)
/** Where a visitor from another town starts, facing away from the ring. */
export const arrivalPlace:Place|undefined=visiting?{id:'portal',name:tr('Портал міст'),current:'',note:'',p:stand,
  target:[stand[0]+Math.sin(outward),stand[1]-Math.cos(outward)]}:undefined

// The label is written as HTML, and the address may come from a stranger's link.
const host=(url:string)=>safeUrl(url)!.host.replace(/[^\w.:-]/g,'')
const label=(i:number)=>{
  const {name,url}=gates[i],site=host(url)
  return tr('Крок у портал · ')+(gates[i].image?name+' ('+site+')':site)
}

const splash=1.4
export function townPortals(ui:Panel,calm:boolean,busy:()=>boolean){
  const p=ui.player,talk=ui.talk
  let leaving=-1,since=0,veil:HTMLElement|undefined
  const white=(opacity:number,seconds:number)=>{
    if(!veil){
      veil=document.createElement('div')
      veil.id='portalLight'
      document.body.append(veil)
    }
    veil.style.cssText=`position:fixed;inset:0;z-index:999;background:#fff;pointer-events:none;opacity:${1-opacity}`
    veil.getBoundingClientRect()
    veil.style.transition=`opacity ${seconds}s ease-out`
    veil.style.opacity=String(opacity)
  }
  const near=()=>leaving>=0||p.drive||p.trip||p.craft?.active||p.seat||p.inClub||busy()?-1:ringAt(p.x,p.z)
  // Back from the other town with the browser's own button.
  addEventListener('pageshow',e=>{
    if(!e.persisted)return
    if(leaving>=0)water.enter[leaving].value=0
    leaving=-1;veil?.remove();veil=undefined
  })
  const enter=(ring:number)=>{
    const url=travelUrl(gates[ring].url,self)
    if(!url)return
    leaving=ring;since=0
    ui.release()
    telemetry?.used('travel','portal')
    white(1,calm?.3:splash)
    setTimeout(()=>location.assign(url),calm?350:splash*1000+100)
  }
  // The same key talks to people in the street. The portal has none beside it.
  ui.talk={
    get offer(){const ring=near();return ring<0?talk?.offer:label(ring)},
    get card(){return near()<0?talk?.card:undefined},
    use(){const ring=near();if(ring<0)talk?.use();else enter(ring)}
  }
  return {
    frame(dt:number,seconds:number,night:number){
      water.time.value=calm?0:seconds%1000
      water.night.value=night
      for(const [i,s] of rings.entries()){
        const [x,z]=spot(s,0),d=Math.hypot(p.x-x,p.z-z)
        water.close[i].value=Math.max(0,Math.min(1,(6-d)/4.4))
      }
      if(leaving>=0&&!calm){since+=dt;water.enter[leaving].value=Math.min(1,since/splash)}
    },
    /** The city is on screen: a visitor comes out of the light. */
    reveal(){
      if(!arrivalPlace)return
      white(0,1.1)
      setTimeout(()=>{if(leaving<0){veil?.remove();veil=undefined}},1300)
      telemetry?.used('travel','portal-arrival')
      ui.toast(tr('Вітаємо у Запоріжжі! Портал за спиною веде назад'),5200)
    }
  }
}
