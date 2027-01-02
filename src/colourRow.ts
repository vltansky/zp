import type {Point} from './types.ts'
import {tuningMenu} from './tuningMenu.ts'
import {rewardActions} from './rewardActions.ts'
import {lockedPaint,markPaint,previewPaint} from './paintPreview.ts'
import {telemetry} from './telemetry.ts'
import {platePicker} from './personalPlate.ts'
import {earnedPaint,paintOpen} from './paintLock.ts'
import {activeSeconds} from './playRewards.ts'
import {coatOf,colours,factory,rereadCoats,setCoat} from './carCoat.ts'
import {carIndex} from './carChoice.ts'
import {tr} from './i18n.ts'
import type {Player} from './motion.ts'

// The row of colours under the transport cards and beside the car model in the
// menu. A tap paints the car at once and leaves the row open to try another.
export function colourRow(hosts:Iterable<HTMLElement>,p:Player,title:(colour:string)=>string,mark:(point:Point)=>void){
  const picker=platePicker(document.querySelector<HTMLElement>('#pane-transport .colours')!)
  const tuning=tuningMenu(document.querySelector<HTMLElement>('#pane-transport .colours')!,p,mark)
  const rows=[...hosts].map(host=>{
    const name=document.createElement('span'),line=document.createElement('div')
    line.setAttribute('role','group');line.setAttribute('aria-label',tr('Колір авто'))
    const sample=document.createElement('img')
    sample.className='paintSample';sample.alt='';sample.hidden=true
    sample.onerror=()=>{sample.hidden=true}
    const buttons=[tr('Заводський колір'),...colours.map(c=>c.name)].map((label,n)=>{
      const b=document.createElement('button')
      b.type='button';b.title=label;b.setAttribute('aria-label',label)
      if(n)b.style.setProperty('--paint','#'+colours[n-1].hex.toString(16).padStart(6,'0'))
      else b.className='stock'
      b.onclick=()=>{
        const note=lockedPaint(n,activeSeconds())
        if(note){
          previewPaint(n)
          name.textContent=note
          sample.src='/zp/lobby/cars/'+carIndex(p)+'-'+n+'.webp'
          sample.hidden=false
          return
        }
        setCoat(p,n)
        if(earnedPaint(n))telemetry?.used('reward-equip',colours[n-1].id)
        show()
      }
      line.append(b)
      return b
    })
    host.append(name,sample,line)
    return {host,name,buttons,sample}
  })
  // A bus keeps its livery and a passenger does not repaint the driver's car.
  const available=()=>!p.borrowed?.bus&&!p.trip&&!p.ride
  function show(){
    const seconds=activeSeconds()
    picker(seconds)
    tuning.refresh()
    const n=coatOf(p),stock=factory[carIndex(p)][1]
    for(const {host,name,buttons,sample} of rows){
      sample.hidden=true
      host.hidden=!available()
      name.textContent=title(n?colours[n-1].name:tr('Заводський колір'))
      buttons[0].style.setProperty('--paint','#'+stock.toString(16).padStart(6,'0'))
      buttons.forEach((b,i)=>{if(i)markPaint(b,i,seconds,colours[i-1].name);b.setAttribute('aria-pressed',String(i===n))})
    }
  }
  // Before rewardActions, which draws the row again on the same events.
  for(const event of ['zp-progress-restored','zp-badge'])window.addEventListener(event,rereadCoats)
  show()
  rewardActions(p,show,available,tuning)
  return {show,available,garage:tuning.garage,
    buttons:(root:HTMLElement)=>rows.find(r=>root.contains(r.host))!.buttons,
    next(){
      if(!available())return
      const seconds=activeSeconds(),size=colours.length+1
      let n=(coatOf(p)+1)%size
      while(!paintOpen(n,seconds))n=(n+1)%size
      setCoat(p,n)
      if(earnedPaint(n))telemetry?.used('reward-equip',colours[n-1].id)
      show()
    }}
}
