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
/** Drops of very different sizes, most of them away from the middle. */
const glass=()=>{
  let out=''
  for(let i=0;i<15;i++){
    const a=i*2.4,far=16+i*2.6,x=50+Math.cos(a)*far,y=46+Math.sin(a)*far*.8,r=i<4?11-i*1.6:1+i%5*.9
    out+=`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${r.toFixed(1)}" ry="${(r*1.15).toFixed(1)}"/><rect x="${(x-r*.2).toFixed(1)}" y="${y.toFixed(1)}" width="${(r*.4).toFixed(1)}" height="${(r*2.1).toFixed(1)}" rx="${(r*.2).toFixed(1)}"/>`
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
