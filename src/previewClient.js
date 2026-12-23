// All layers share the street crop. Only opacity and transforms change.
function launch(zoom){
  const container=document.getElementById('loading')
  const params=new URLSearchParams(location.search)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  if(!container||location.hash||params.has('menu')||params.has('qa')||reduced.matches)return
  const view=document.createElement('div')
  view.className='aprilView'
  view.setAttribute('aria-hidden','true')
  const blocks=[5,14,35,68].map(at=>({at,layer:view.appendChild(document.createElement('div'))}))
  container.prepend(view)
  const drift=view.animate([{transform:'scale(1.01)'},{transform:'scale(1.075) translate(1%,.65%)'}],
    {duration:13500,easing:'ease-in-out',direction:'alternate',iterations:Infinity})
  let closed=false,resolve
  const done=new Promise(r=>resolve=r)
  function skip(){
    closed=true
    reduced.removeEventListener('change',skip)
    drift.cancel()
    resolve()
  }
  reduced.addEventListener('change',skip)
  window.zpArrival={
    progress(n){
      for(const {at,layer} of blocks)if(n>=at)layer.classList.add('built')
    },
    ready(){
      if(!closed){
        const transform=getComputedStyle(view).transform
        drift.cancel()
        view.animate([{transform},{transform:'scale('+zoom+')'}],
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
