import {plainKey} from '../cardKeys.ts'
import {tr} from '../i18n.ts'
import {telemetry} from '../telemetry.ts'

// One short invitation per city load. Leave the games and editor in their usual menu.
export function spotlight(touch:boolean,available:()=>boolean,featured:()=>void,all:()=>void){
  const news=document.getElementById('news')
  if(!news)return
  const row=document.createElement('div')
  row.id='gameSpotlight'
  const cap=(key:string)=>touch?'':'<kbd>'+key+'</kbd>'
  row.innerHTML='<button id="goldSpot">'+tr('Поліція та грабіжники')+cap('6')+'</button><button id="allSpot">'+tr('Усі ігри')+cap('J')+'</button>'
  const keys=new AbortController()
  let visible=0,wait=0
  const finish=()=>{clearInterval(timer);keys.abort();row.remove()}
  const select=(action:string,go:()=>void)=>{
    if(!available()||!row.checkVisibility({visibilityProperty:true}))return
    telemetry?.used('gold',action)
    finish();go()
  }
  const first=row.querySelector('button')!
  const games=row.querySelector<HTMLButtonElement>('#allSpot')!
  first.onclick=()=>select('street-play',featured)
  games.onclick=()=>select('street-games',all)
  window.addEventListener('keydown',e=>{
    if(!row.isConnected||!['Digit6','KeyJ'].includes(e.code)||e.shiftKey||!plainKey(e))return
    if(document.querySelector('#voicePeople:not([hidden])'))return
    if(e.code==='Digit6'&&!touch)first.click()
    if(e.code==='KeyJ'&&row.checkVisibility({visibilityProperty:true})&&available()){
      e.preventDefault();e.stopImmediatePropagation();games.click()
    }
  },{capture:true,signal:keys.signal})
  // Wait for onboarding to clear. A hidden HUD must not count as an impression.
  const timer=setInterval(()=>{
    if(++wait>120||visible>=16){finish();return}
    if(document.hidden||!available()||document.querySelector('#loading,#driveStart,dialog[open]')){
      row.remove();return
    }
    if(!row.isConnected)news.append(row)
    if(!row.checkVisibility({visibilityProperty:true}))return
    if(row.getBoundingClientRect().bottom>innerHeight*.54){row.remove();return}
    visible++
    if(visible===1){
      telemetry?.used('gold','shown')
      telemetry?.used('gold','street')
    }
  },1000)
  return finish
}
