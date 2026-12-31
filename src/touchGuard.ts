// Safari can show its loupe or zoom a held touch even when touch-action is none.
// Pointer Events drive the game and are unaffected by canceling these events.
export function touchGuard(elements:HTMLElement[],held:()=>boolean,signal?:AbortSignal){
  const controller=new AbortController()
  if(signal?.aborted)return
  signal?.addEventListener('abort',()=>controller.abort(),{once:true,signal:controller.signal})
  const options={signal:controller.signal}
  const touchOptions={...options,passive:false}
  const editable='input,textarea,select,[contenteditable]:not([contenteditable="false"])'
  const target=(e:Event)=>e.target instanceof Element?e.target:e.target instanceof Node?e.target.parentElement:null
  const skip=(e:Event)=>!!target(e)?.closest(editable)
  const inside=(e:Event)=>{const t=target(e);return !!t&&elements.some(element=>element.contains(t))}
  const cancel=(e:Event)=>{if(!skip(e)&&e.cancelable)e.preventDefault()}

  // These two buttons act on click, which a canceled touchstart suppresses.
  const taps=new Map<number,{button:HTMLButtonElement;x:number;y:number}>()
  for(const element of elements){
    element.addEventListener('touchstart',e=>{
      if(skip(e))return
      cancel(e)
      const active=document.activeElement
      if(active instanceof HTMLElement&&active.matches(editable))active.blur()
      const button=target(e)?.closest<HTMLButtonElement>('#pad #myCar,#pad #cigarette')
      if(button&&e.defaultPrevented){
        for(const t of Array.from(e.changedTouches))taps.set(t.identifier,{button,x:t.clientX,y:t.clientY})
      }
    },touchOptions)
    element.addEventListener('touchmove',cancel,touchOptions)
    element.addEventListener('touchend',e=>{
      for(const t of Array.from(e.changedTouches)){
        const tap=taps.get(t.identifier)
        if(!tap)continue
        taps.delete(t.identifier)
        if(e.cancelable)e.preventDefault()
        if(tap.button.isConnected&&!tap.button.disabled&&Math.hypot(t.clientX-tap.x,t.clientY-tap.y)<=12)tap.button.click()
      }
    },touchOptions)
    element.addEventListener('touchcancel',e=>{for(const t of Array.from(e.changedTouches))taps.delete(t.identifier)},options)
    element.addEventListener('selectstart',cancel,options)
    element.addEventListener('contextmenu',cancel,options)
  }

  let gesture=false
  document.addEventListener('gesturestart',e=>{
    const t=target(e)
    gesture=!skip(e)&&(inside(e)||held()&&!t?.closest('dialog,#cityChat,#atlas,#mapSide'))
    if(gesture&&e.cancelable)e.preventDefault()
  },touchOptions)
  document.addEventListener('gesturechange',e=>{
    if(gesture&&!skip(e)&&e.cancelable)e.preventDefault()
  },touchOptions)
  document.addEventListener('gestureend',()=>{gesture=false},options)
}
