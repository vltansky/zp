import {connectedPad,radial} from '../gamepad.ts'

// What the player of any mode has over the picture: one or two round buttons for
// the thumb, a short message in the middle, and the stick from keys, touch or pad.

const style=`
#modeKeys{display:contents}
#modeKeys .banner{position:absolute;left:50%;top:24%;transform:translateX(-50%);padding:10px 22px;border-radius:12px;background:var(--panel);text-align:center;font-size:1.05rem;pointer-events:none}
#modeKeys .banner b{display:block;font-size:1.9rem;line-height:1.1;color:var(--accent)}
#modeKeys .banner[hidden]{display:none}
#modeKeys .power{position:absolute;left:50%;bottom:calc(var(--pad) + 64px);width:190px;height:9px;margin-left:-95px;border-radius:5px;background:oklch(1 0 0/.2);overflow:hidden;pointer-events:none}
#modeKeys .power::before{content:"";display:block;height:100%;background:linear-gradient(90deg,#7fd34e,#f3b62b 65%,#e2502b);transform:scaleX(var(--v,0));transform-origin:left}
/* Over the thumbs. */
.touchUi #modeKeys .power{bottom:calc(var(--edge,var(--pad)) + 152px)}
#modeKeys .power[hidden]{display:none}
#modeKeys button{position:absolute;right:calc(var(--pad) + var(--safeR,0px));bottom:var(--edge,var(--pad));width:92px;height:92px;border-radius:50%;background:var(--glass,var(--panel));border:2px solid oklch(.87 .13 83/.9);font-weight:680;font-size:.95rem;touch-action:none;-webkit-user-select:none;user-select:none}
#modeKeys .second{right:calc(var(--pad) + var(--safeR,0px) + 92px);bottom:calc(var(--edge,var(--pad)) + 62px);width:76px;height:76px;border:1px solid #fff8}
#modeKeys .third{bottom:calc(var(--edge,var(--pad)) + 104px);right:calc(var(--pad) + var(--safeR,0px) + 8px);width:64px;height:64px;border:1px solid #fff8}
/* Clear of the round buttons under the menu. */
.touchUi #modeKeys #gameTip{max-width:calc(100vw - 150px)}
/* One message at a time on a narrow screen. */
.touchUi #modeKeys:has(.banner:not([hidden])) #gameTip{visibility:hidden}
#modeKeys button.down{background:var(--accent);color:var(--bg)}
`

export function modePanel<K extends string>(touch:boolean,ids:readonly [K,...K[]]){
  const sheet=document.createElement('style'),panel=document.createElement('div'),banner=document.createElement('div')
  sheet.textContent=style
  document.head.append(sheet)
  panel.id='modeKeys';banner.className='banner';banner.hidden=true;banner.setAttribute('role','status')
  panel.append(banner)
  const held=Object.fromEntries(ids.map(id=>[id,false])) as Record<K,boolean>
  // The first is the large one.
  const buttons=touch?ids.map((id,i)=>{
    const b=document.createElement('button')
    b.type='button';b.className=['','second','third'][i]
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held[id]=true;b.classList.add('down')}
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{held[id]=false;b.classList.remove('down')}
    panel.append(b)
    return b
  }):[]
  let until=0
  return {
    panel,held,
    labels(...texts:string[]){texts.forEach((text,i)=>{if(buttons[i].textContent!==text)buttons[i].textContent=text})},
    say(title:string,text:string,seconds:number){
      banner.replaceChildren(Object.assign(document.createElement('b'),{textContent:title}),text)
      banner.hidden=false;until=seconds
    },
    frame(dt:number){if(!banner.hidden&&(until-=dt)<=0)banner.hidden=true},
    release(){for(const id of ids)held[id]=false;banner.hidden=true;for(const b of buttons)b.classList.remove('down')},
    dispose(){sheet.remove()}
  }
}
/** The stick, at most 1 long, whichever way the player holds it. */
export function steering(x:number,y:number,keys:ReadonlySet<string>|undefined){
  const key=(...list:string[])=>list.some(k=>keys?.has(k))
  const pad=connectedPad(typeof navigator==='undefined'?undefined:navigator),button=(i:number)=>!!pad?.buttons[i]?.pressed
  const [px,py]=radial(pad?.axes[0]??0,pad?.axes[1]??0)
  let right=x+px,up=y-py+Number(key('ArrowUp'))-Number(key('ArrowDown'))
  const size=Math.hypot(right,up)
  if(size>1){right/=size;up/=size}
  return {right,up,size,key,button}
}
