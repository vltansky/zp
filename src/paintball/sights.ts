import {paints} from './scene.ts'

// What lies flat over the picture: the cross in the middle, the tick of a hit, and
// paint on the glass of the mask when it was you.

const style=`
#aim{position:absolute;left:50%;top:50%;width:30px;height:30px;margin:-15px;pointer-events:none;color:#fff;filter:drop-shadow(0 0 1.5px #000c)}
#aim[hidden],#blot[hidden]{display:none}
#aim.on{color:#ffe14a}
#aim .hit{opacity:0}
#blot{position:fixed;inset:0;z-index:-1;pointer-events:none;opacity:0}
#blot svg{position:absolute;width:100%;height:100%;fill:currentColor;stroke:none}
.touchUi #modeKeys button.down{background:var(--accent)}
`
const cross='<svg viewBox="-15 -15 30 30" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M0-11V-5M0 5V11M-11 0H-5M5 0H11"/><circle r="1.1" fill="currentColor" stroke="none"/><path class="hit" stroke="#ff5a4d" stroke-width="2.6" d="M-10-10L-5-5M10-10L5-5M-10 10L-5 5M10 10L5 5"/></svg>'
/** Splashes of very different sizes, most of them away from the middle: a round heart, rays that end in drops, and one that runs down. */
const glass=()=>{
  let out='',seed=11
  const random=()=>(seed=seed*16807%2147483647)/2147483647,n=(x:number)=>x.toFixed(1)
  for(let i=0;i<13;i++){
    const turn=i*2.4,far=20+i*2.6,x=50+Math.cos(turn)*far,y=44+Math.sin(turn)*far*.8,r=i<5?6.4-i*.8:.6+random()*1.5,rays=i<5?15:7
    let edge=''
    for(let k=0;k<rays;k++){
      const at=(j:number,d:number)=>n(x+Math.cos((k+j)/rays*6.283)*r*d)+' '+n(y+Math.sin((k+j)/rays*6.283)*r*d),long=1.15+random()**2*1.1,down=i<5&&k===Math.round(rays/4)?2.6:long
      edge+=(k?'L':'M')+at(0,.92)+'Q'+at(.42,1)+' '+at(.43,down)+'Q'+at(.5,down+.22)+' '+at(.57,down)+'Q'+at(.58,1)+' '+at(1,.92)
      if(random()<.45){const d=down+.3+random()*.5,a=(k+.5)/rays*6.283;out+=`<circle cx="${n(x+Math.cos(a)*r*d)}" cy="${n(y+Math.sin(a)*r*d)}" r="${n(r*(.05+random()*.1))}"/>`}
    }
    out+=`<path d="${edge}Z"/>`
  }
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">${out}</svg>`
}
export function sights(panel:HTMLElement,calm:boolean){
  const sheet=document.createElement('style'),aim=document.createElement('div'),blot=document.createElement('div')
  sheet.textContent=style;document.head.append(sheet)
  aim.id='aim';aim.innerHTML=cross;aim.hidden=true;aim.ariaHidden='true'
  blot.id='blot';blot.innerHTML=glass();blot.hidden=true;blot.ariaHidden='true'
  panel.append(blot,aim)
  const hit=aim.querySelector<SVGElement>('.hit')!
  let tick=0,wet=0
  return {
    show(on:boolean,target:boolean){
      if(aim.hidden===on)aim.hidden=!on
      aim.classList.toggle('on',target)
    },
    mark(){tick=.45},
    blot(team:0|1){wet=2.2;blot.style.color='#'+paints[team].toString(16).padStart(6,'0')},
    frame(dt:number){
      tick=Math.max(0,tick-dt);wet=Math.max(0,wet-dt)
      hit.style.opacity=String(Math.min(1,tick*5))
      if(blot.hidden!==!wet)blot.hidden=!wet
      // Less of it for those who asked for less motion.
      if(wet)blot.style.opacity=String(Math.min(calm?.35:.9,wet))
    },
    dispose(){sheet.remove()}
  }
}
