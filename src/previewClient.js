// Runs inline before the game module. The poster remains underneath until
// WebGL has painted, including when policy blocks workers or GPU access.
function launch(data,sheets,mobileDevice){
  window.zpOpenOverlook=(point,onClose)=>{
    const dialog=document.createElement('dialog')
    dialog.id='overlook'
    dialog.setAttribute('aria-label','Тривимірна мапа міста')
    document.body.append(dialog)
    dialog.showModal()
    let failed=false
    const view=aerialView(dialog,data,sheets,point,()=>{
      failed=true
      dialog.close()
    })
    dialog.addEventListener('close',()=>{
      view.dispose()
      dialog.remove()
      onClose(failed)
    },{once:true})
    return dialog
  }
  const container=document.getElementById('loading')
  const params=new URLSearchParams(location.search)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  if(!container||location.hash||params.has('menu')||params.has('qa')||reduced.matches)return
  if(mobileDevice(location.search,navigator.userAgent,navigator.maxTouchPoints,
    matchMedia('(pointer:coarse)').matches,matchMedia('(hover:hover)').matches))return
  window.zpArrival=aerialView(container,data,sheets)
}

function aerialView(container,data,sheets,point,onFailure){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const hint=container.querySelector('#arrivalHint')
  const template=document.getElementById('overlookTools')
  const controls=template?.content.firstElementChild.cloneNode(true)
  const enter=controls?.querySelector('button')
  if(enter)enter.textContent=point?'Повернутися до гри':'Продовжити проліт'
  if(controls)container.append(controls)
  const input=new AbortController(),{signal}=input
  let worker,canvas,send,timer,resolve,drag
  let closed=false,exploring=!!point,streetReady=false,landing=false,fading=false
  const done=new Promise(r=>resolve=r)
  const bounds=()=>{
    const scale=Math.min(devicePixelRatio,1920/Math.max(innerWidth,innerHeight))
    return {width:Math.max(1,Math.round(innerWidth*scale)),height:Math.max(1,Math.round(innerHeight*scale))}
  }
  const resize=()=>send?.(bounds())
  function skip(){
    if(closed)return
    closed=true
    clearTimeout(timer)
    input.abort()
    container.classList.remove('arrival-map')
    if(controls)controls.hidden=true
    if(hint)hint.hidden=true
    if(worker&&canvas.style.opacity==='0')worker.terminate()
    else send?.({stop:true})
    resolve()
  }
  function dispose(){
    skip()
    send?.({dispose:true})
    worker?.terminate()
    canvas?.remove()
  }
  function descend(){
    if(closed||landing||exploring||!streetReady)return
    landing=true
    drag=undefined
    showControls()
    clearTimeout(timer)
    send({finish:true})
    timer=setTimeout(()=>{
      send({stop:true})
      crossfade()
    },4500)
  }
  function showControls(){
    const active=exploring&&!closed&&!landing
    container.classList.toggle('arrival-map',active||landing)
    if(controls)controls.hidden=!active
    if(hint)hint.hidden=active||landing||canvas.style.opacity==='0'
    canvas.tabIndex=active?0:-1
  }
  function toggle(){
    if(closed||landing)return
    if(point)return container.close()
    exploring=!exploring
    drag=undefined
    send({explore:exploring})
    showControls()
    descend()
  }
  enter?.addEventListener('click',toggle,{signal})
  const view={
    get exploring(){return !closed&&exploring},
    ready(){
      streetReady=true
      descend()
      if(!closed&&!landing&&canvas.style.opacity==='0')timer=setTimeout(skip,2900)
      return done
    },
    skip,dispose
  }
  addEventListener('resize',resize,{signal})
  if(!point)reduced.addEventListener('change',skip,{signal})
  const move=(dx=0,dy=0,turn=0,pitch=0,zoom=0)=>send({move:[dx,dy,turn,pitch,zoom]})
  addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||
      (point&&(!(e.target instanceof Node)||!container.contains(e.target))&&e.target!==document.body)||
      e.target instanceof Element&&e.target.closest('input,select,textarea,[contenteditable=true]'))return
    if((e.code==='KeyM'&&!e.shiftKey&&!landing)||(e.code==='Escape'&&view.exploring)){
      e.preventDefault()
      if(!e.repeat)toggle()
      return
    }
    if(!view.exploring||e.target!==canvas&&e.target!==document.body)return
    switch(e.key){
      case 'ArrowLeft':move(.048);break
      case 'ArrowRight':move(-.048);break
      case 'ArrowUp':move(0,.048);break
      case 'ArrowDown':move(0,-.048);break
      case 'q':case 'Q':move(0,0,-.105);break
      case 'e':case 'E':move(0,0,.105);break
      case '+':case '=':move(0,0,0,0,-.16);break
      case '-':move(0,0,0,0,.16);break
      default:return
    }
    e.preventDefault()
  },{signal,capture:true})

  function crossfade(){
    if(closed||fading)return
    fading=true
    clearTimeout(timer)
    const fade=container.animate?.([{opacity:1},{opacity:0}],{
      duration:350,easing:'ease-in-out',fill:'forwards'
    })
    if(fade)fade.finished.then(resolve,resolve)
    else resolve()
  }
  function receive(message){
    if(closed)return
    if(message==='failed'){
      dispose()
      onFailure?.()
      return
    }
    if(message==='shown'){
      canvas.style.opacity='1'
      if(exploring)clearTimeout(timer)
      showControls()
      if(point)canvas.focus()
    }
    // Match the game's high camera before fading to the live descent.
    if(message==='landed')crossfade()
  }
  function start(threaded){
    canvas?.remove()
    canvas=document.createElement('canvas')
    canvas.style.opacity='0'
    canvas.tabIndex=exploring?0:-1
    canvas.setAttribute('aria-label','Тривимірна мапа міста')
    canvas.setAttribute('aria-description','Стрілки переміщують мапу, плюс і мінус змінюють масштаб, Q і E повертають камеру.')
    canvas.oncontextmenu=e=>e.preventDefault()
    canvas.onpointerdown=e=>{
      if(!view.exploring||!e.isPrimary||e.button!==0&&e.button!==2)return
      canvas.focus()
      canvas.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,orbit:e.button===2}
    }
    canvas.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return
      const dx=(e.clientX-drag.x)/canvas.clientHeight,dy=(e.clientY-drag.y)/canvas.clientHeight
      drag.x=e.clientX;drag.y=e.clientY
      if(drag.orbit||e.shiftKey)move(0,0,-dx*3,dy*1.6)
      else move(dx,dy)
    }
    canvas.onlostpointercapture=()=>{drag=undefined}
    canvas.addEventListener('wheel',e=>{
      if(!view.exploring)return
      e.preventDefault()
      const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1)
      move(0,0,0,0,Math.max(-.25,Math.min(.25,delta*.0016)))
    },{passive:false})
    container.insertBefore(canvas,container.querySelector('.loadTrack'))
    const layers=sheets.map(([url,...rect])=>[url.startsWith('data:')?url:new URL(url,document.baseURI).href,...rect])
    const initial={data,layers,...bounds(),finish:landing,explore:exploring,point}
    if(threaded&&canvas.transferControlToOffscreen&&window.Worker){
      const url=URL.createObjectURL(new Blob(['('+flight.toString()+')(self)'],{type:'text/javascript'}))
      try{
        worker=new Worker(url)
        worker.onmessage=e=>receive(e.data)
        worker.onerror=e=>{
          e.preventDefault()
          worker.terminate()
          if(!closed)start(false)
        }
        const offscreen=canvas.transferControlToOffscreen()
        send=message=>worker.postMessage(message)
        worker.postMessage({...initial,canvas:offscreen},[offscreen])
        return
      }catch{
        worker?.terminate()
        return start(false)
      }finally{URL.revokeObjectURL(url)}
    }
    worker=undefined
    const local={postMessage:receive}
    flight(local)
    send=message=>local.onmessage({data:message})
    send({...initial,canvas})
  }
  start(true)
  if(point)showControls()
  return view
}
