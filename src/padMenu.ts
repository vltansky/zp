import {focusStep} from './gamepad.ts'
// Gamepad focus inside an open dialog. Up and down walk the visible
// controls, left and right step a list or slider, A presses the focus.
const shown=(e:HTMLElement)=>!(e as HTMLButtonElement).disabled&&e.getClientRects().length>0
const fire=(e:HTMLElement)=>{
  e.dispatchEvent(new Event('input',{bubbles:true}))
  e.dispatchEvent(new Event('change',{bubbles:true}))
}
function nudge(e:Element,step:number){
  if(e instanceof HTMLSelectElement){
    const i=Math.max(0,Math.min(e.options.length-1,e.selectedIndex+step))
    if(i!==e.selectedIndex){e.selectedIndex=i;fire(e)}
    return true
  }
  if(e instanceof HTMLInputElement&&e.type==='range'){
    const min=+e.min||0,max=e.max===''?100:+e.max
    e.valueAsNumber=Math.max(min,Math.min(max,e.valueAsNumber+step*(max-min)/48));fire(e)
    return true
  }
  return false
}
// B leaves a dialog through its own cancel path, like Escape, so a handler
// that restores pause runs. A dialog without one simply closes.
export function dismiss(dlg:Pick<HTMLDialogElement,'dispatchEvent'|'close'>){
  if(dlg.dispatchEvent(new Event('cancel',{cancelable:true})))dlg.close()
}
export function focusMenuStep(root:HTMLElement,step:number){
  const list=[...root.querySelectorAll<HTMLElement>('button,input,select,a[href],summary')].filter(shown)
  const active=list.findIndex(control=>control===document.activeElement)
  const next=list[focusStep(list.length,active,step)]
  next?.focus()
  return next
}
export function padMenu(root:HTMLElement,nav:'up'|'down'|'left'|'right'|'confirm'){
  const focused=document.activeElement
  const active=focused instanceof HTMLElement&&root.contains(focused)&&focused!==root?focused:undefined
  if(nav==='confirm'){
    if(!active)return
    // A cycles a list. A slider only answers left and right.
    if(active instanceof HTMLSelectElement){
      if(active.options.length){active.selectedIndex=(active.selectedIndex+1)%active.options.length;fire(active)}
    }else if(!(active instanceof HTMLInputElement&&active.type==='range'))active.click()
    return
  }
  const step=nav==='up'||nav==='left'?-1:1
  if((nav==='left'||nav==='right')&&active&&nudge(active,step))return
  focusMenuStep(root,step)?.scrollIntoView?.({block:'nearest'})
}
