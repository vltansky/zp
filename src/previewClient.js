// game.css picks the loading picture by season before the game itself arrives.
// The same rule as season.ts.
function dress(initial){
  const params=new URLSearchParams(location.search),known=value=>value==='summer'||value==='winter'
  let season=params.get('season')
  const now=new Date(),october=now.getMonth()===9&&now.getDate()<=14&&!params.has('season')&&!navigator.webdriver
  if(!known(season)&&(params.has('qa')||params.has('fair')||october))season='summer'
  if(!known(season))try{season=localStorage.getItem('zp-season')}catch{}
  document.documentElement.classList.toggle(known(season)?season:initial,true)
}
// Choose the language before the first paint. i18n.ts reads it from the page.
// A choice in the menu wins, then the language of an earlier visit. Whoever
// played before English existed keeps Ukrainian. A new player gets it with a
// Ukrainian, Russian or Belarusian browser or a clock set in Ukraine, English
// otherwise. Checks and search robots see the original.
function speak(){
  const params=new URLSearchParams(location.search),known=value=>value==='uk'||value==='en'
  let language=params.get('lang')
  if(!known(language))language=undefined
  if(!language&&(params.has('qa')||navigator.webdriver||/bot|crawl|spider/i.test(navigator.userAgent)))language='uk'
  if(!language)try{
    const saved=localStorage.getItem('zp-lang')
    if(known(saved))language=saved
    else if(localStorage.getItem('zp-played'))language='uk'
  }catch{}
  if(!language){
    let zone=''
    try{zone=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch{}
    const spoken=navigator.languages?.length?navigator.languages:[navigator.language||'']
    language=spoken.some(l=>/^(uk|ru|be)\b/i.test(l))||/^Europe\/(Kyiv|Kiev|Zaporozhye|Uzhgorod|Simferopol)$/.test(zone)?'uk':'en'
    try{localStorage.setItem('zp-lang',language)}catch{}
  }
  if(language!=='en')return
  document.documentElement.lang='en'
  document.title='Zaporizhzhia · The city we remember'
  const track=document.querySelector('.loadTrack')
  if(!track)return
  track.querySelector('strong').textContent='Loading…'
  track.querySelector('small').textContent='Starting the game'
}
// Street and buildings share a projection. During loading the compositor only
// moves small crops of the four sheets. No second game scene or animation loop.
function launch({zoom,tilt,shift,cityTilt,streetTilt},layouts){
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
  // The car's distance below the middle of the picture, which covers the screen.
  const below=()=>{
    const {width,height}=layouts[+portrait.matches]
    return shift/2*Math.max(view.clientHeight,view.clientWidth*height/width)
  }
  // Everything moves toward the car.
  const aim=()=>{view.style.transformOrigin='50% calc(50% + '+below()+'px)'}
  aim()
  window.addEventListener('resize',aim)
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
    window.removeEventListener('resize',aim)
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
        // Match the ground around the car as the live camera pitches down and
        // brings the car to the middle. Perspective foreshortens the avenue by
        // one extra cosine along its length.
        const ratio=Math.cos(street?streetTilt:cityTilt)/Math.cos(tilt),wide=zoom*ratio
        view.animate([{transform},{transform:'translateY('+-below()+'px) scale('+wide+','+wide*ratio+')'}],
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
