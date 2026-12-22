// Runs inline before the game module. The poster remains underneath until
// WebGL has painted, including when policy blocks workers or GPU access.
function launch(data,sheets,mobileDevice){
  const container=document.getElementById('loading')
  const params=new URLSearchParams(location.search)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  if(!container||location.hash||params.has('menu')||params.has('qa')||reduced.matches)return
  // This runs before the game module. Use its detector before creating
  // the flight canvas on shared-memory devices.
  if(mobileDevice(location.search,navigator.userAgent,navigator.maxTouchPoints,
    matchMedia('(pointer:coarse)').matches,matchMedia('(hover:hover)').matches))return
  // Begin narrowing the view on the first paint. The poster and the
  // first GPU frame share a camera, so both inherit the same crop.
  const approach=container.animate?.([{transform:'scale(1)'},{transform:'scale(1.08)'}],
    {duration:2100,easing:'ease-in-out',direction:'alternate',iterations:Infinity})
  let worker,canvas,drift,send,closed=false,requested=false,timer,resolve
  const done=new Promise(r=>resolve=r)
  const bounds=()=>{
    const scale=Math.min(devicePixelRatio,1920/Math.max(innerWidth,innerHeight))
    return {width:Math.max(1,Math.round(innerWidth*scale)),height:Math.max(1,Math.round(innerHeight*scale))}
  }
  const resize=()=>send?.(bounds())
  function skip(){
    if(closed)return
    closed=true
    approach?.cancel()
    drift?.cancel()
    clearTimeout(timer)
    removeEventListener('resize',resize)
    reduced.removeEventListener('change',skip)
    // If input arrives before the first draw, cancel the worker's
    // texture and mesh preparation instead of queuing a stop behind it.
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
  window.zpArrival={
    ready(){
      if(!closed&&!requested){
        requested=true
        if(drift){
          const transform=getComputedStyle(canvas).transform
          drift.cancel()
          canvas.animate([{transform},{transform:'none'}],{duration:500,easing:'ease-in-out'})
        }
        send({finish:true})
        timer=setTimeout(skip,2400)
      }
      return done
    },
    skip,dispose
  }
  addEventListener('resize',resize)
  reduced.addEventListener('change',skip)
  function receive(message){
    if(closed)return
    if(message==='failed')return dispose()
    if(message==='shown'){
      canvas.style.opacity='1'
      if(approach){
        const transform=getComputedStyle(container).transform
        approach.cancel()
        // Let the moving 3D camera take over the zoom before landing.
        container.animate([{transform},{transform:'none'}],{duration:950,easing:'ease-in-out'})
      }
    }
    if(message==='hover'&&!requested){
      // Move just the map, keeping the loading text still. Scale enough
      // to cover the edges during the gentle pan.
      drift=canvas.animate?.([{transform:'none'},{transform:'scale(1.08) translate(2%,1%)'},
        {transform:'scale(1.10) translate(-2%,-1%)'}],
        {duration:9000,easing:'ease-in-out',direction:'alternate',iterations:Infinity})
    }
    if(message==='landed'){
      clearTimeout(timer)
      // Both cameras now look down from 54 m. Blend lighting and road
      // detail at a fixed pose before starting the live chase-camera descent.
      const fade=container.animate?.([{opacity:1},{opacity:0}],{
        duration:350,easing:'ease-in-out',fill:'forwards'
      })
      if(fade)fade.finished.then(resolve,resolve)
      else resolve()
    }
  }
  function start(threaded){
    canvas?.remove()
    canvas=document.createElement('canvas')
    canvas.style.opacity='0'
    container.insertBefore(canvas,container.querySelector('.loadTrack'))
    const layers=sheets.map(([url,...rect])=>[url.startsWith('data:')?url:new URL(url,document.baseURI).href,...rect])
    const initial={data,layers,...bounds(),finish:requested}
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
    const local={postMessage:receive}
    flight(local)
    send=message=>local.onmessage({data:message})
    send({...initial,canvas})
  }
  start(true)
}
