// The loading picture was taken in summer. Snow lies over it by a colour rule in
// game.css, chosen before the game itself arrives. The same rule as season.ts.
function dress(initial){
  const params=new URLSearchParams(location.search)
  let season=params.get('season')
  if(params.has('qa'))season||='summer'
  try{season||=localStorage.getItem('zp-season')}catch{}
  document.documentElement.classList.toggle('winter',(season||initial)==='winter')
}
// Street and buildings share a projection. During loading the compositor only
// moves small crops of the four sheets. No second game scene or animation loop.
function launch({zoom,tilt,streetTilt},layouts){
  const container=document.getElementById('loading')
  const params=new URLSearchParams(location.search)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  if(!container||location.hash||params.get('portal')==='1'||params.has('menu')||params.has('qa')||reduced.matches)return
  const portrait=matchMedia('(orientation:portrait)')
  const view=document.createElement('div')
  const light=navigator.deviceMemory<=2||navigator.hardwareConcurrency<=2||navigator.connection?.saveData
  view.className=light?'aprilView light':'aprilView'
  view.setAttribute('aria-hidden','true')
  const blocks=[5,14,35,68].map(at=>({at,layer:view.appendChild(document.createElement('div'))}))
  container.prepend(view)
  const drift=view.animate([{transform:'scale(1.005)'},{transform:'scale(1.15)'}],
    {duration:24000,easing:'linear',fill:'forwards'})
  let closed=false,resolve
  const done=new Promise(r=>resolve=r)
  function settle(layer){
    layer.classList.remove('rising')
    layer.replaceChildren()
  }
  function flatten(){
    for(const {layer} of blocks)settle(layer)
  }
  function rise(layer,index){
    const {width,height,sheets}=layouts[+portrait.matches]
    const houses=sheets[index]
    // One small batch per milestone. Once settled, return to a single image.
    layer.classList.add('rising')
    const percent=(x,total)=>100*x/total+'%'
    houses.forEach(([x,y,w,h],i)=>{
      const tile=document.createElement('i')
      const delay=i*24
      Object.assign(tile.style,{
        left:percent(x,width),top:percent(y,height),width:percent(w,width),height:percent(h,height),
        backgroundSize:percent(width,w)+' '+percent(height,h),
        backgroundPosition:percent(x,width-w)+' '+percent(y,height-h),
        animationDelay:delay+'ms'
      })
      if(i===houses.length-1)tile.onanimationend=()=>settle(layer)
      layer.appendChild(tile)
    })
  }
  function skip(){
    closed=true
    reduced.removeEventListener('change',skip)
    portrait.removeEventListener('change',flatten)
    drift.cancel()
    resolve()
  }
  portrait.addEventListener('change',flatten)
  reduced.addEventListener('change',skip)
  window.zpArrival={
    progress(n){
      blocks.forEach(({at,layer},i)=>{
        if(n<at||layer.classList.contains('built'))return
        layer.classList.add('built')
        if(!light&&!closed&&n<100&&!document.hidden)rise(layer,i)
      })
    },
    ready(street){
      if(!closed){
        const transform=getComputedStyle(view).transform
        drift.cancel()
        view.classList.add('landing')
        // Match the ground around the car as the smaller street pitches down.
        // Perspective foreshortens the avenue by one extra cosine along its length.
        const ratio=street?Math.cos(streetTilt)/Math.cos(tilt):1
        view.animate([{transform},{transform:'scale('+zoom*ratio+','+zoom*ratio*ratio+')'}],
          {duration:1360,easing:'cubic-bezier(.45,0,.35,1)',fill:'forwards'})
        container.querySelector('.loadTrack').animate([{opacity:1},{opacity:0}],
          {duration:300,delay:180,fill:'forwards'})
        container.animate([{opacity:1},{opacity:0}],{delay:740,duration:620,easing:'ease-in-out',fill:'forwards'})
          .finished.then(skip,skip)
      }
      return done
    },
    skip,dispose(){skip();view.remove()}
  }
}
