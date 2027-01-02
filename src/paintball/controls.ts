import {connectedPad,radial} from '../gamepad.ts'
import {tr} from '../i18n.ts'
import {savedLook} from '../pauseMenu.ts'
import {barrel,assist,type Spot,type View} from './aim.ts'
import {clamp,type Input} from './rules.ts'

// Aim and fire. A mouse looks round and its button fires; on glass the left thumb
// walks and the right one looks, and may fire without leaving the glass: the big
// button also aims while it is held. docs/paintball.md.

const style=`
#paintKeys{display:contents}
#paintKeys .banner{position:absolute;left:50%;top:22%;transform:translateX(-50%);padding:9px 20px;border-radius:12px;background:var(--panel);text-align:center;font-size:1rem;pointer-events:none;max-width:calc(100vw - 32px)}
#paintKeys .banner b{display:block;font-size:1.6rem;line-height:1.1;color:var(--accent)}
#paintKeys [hidden]{display:none!important}
#paintKeys .cross{position:absolute;left:50%;top:50%;width:34px;height:34px;margin:-17px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #0008,inset 0 0 0 1px #0006;pointer-events:none;opacity:.9}
#paintKeys .cross::before{content:"";position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:#fff;box-shadow:0 0 0 1px #0008}
#paintKeys .cross::after{content:"";position:absolute;inset:-7px;border-radius:50%;background:conic-gradient(#fff calc(var(--load,0)*1turn),#fff0 0);-webkit-mask:radial-gradient(closest-side,#0000 86%,#000 88%);mask:radial-gradient(closest-side,#0000 86%,#000 88%);opacity:var(--loading,0)}
#paintKeys .cross.on{border-color:#ff8a5c}
#paintKeys .cross.hit{border-color:#7cf07a;transform:scale(1.35)}
#paintKeys .balls{position:absolute;right:calc(var(--pad) + var(--safeR,0px));bottom:var(--pad);padding:7px 12px;border-radius:9px;background:var(--panel);font-weight:650;font-variant-numeric:tabular-nums;pointer-events:none}
#paintKeys .balls i{display:inline-block;width:10px;height:10px;margin-right:7px;border-radius:50%;background:var(--team)}
#paintKeys .goal{position:absolute;left:0;top:0;min-width:52px;margin:-14px -26px;padding:3px 8px;border-radius:14px;background:#1b1d22d9;border:2px solid var(--tone,#ff4fa0);font-size:.78rem;font-weight:650;text-align:center;white-space:nowrap;pointer-events:none}
#paintKeys .paint{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity 1.1s ease-in}
#paintKeys .paint.on{opacity:.96;transition:none}
#paintKeys .glass{position:absolute;right:0;top:84px;bottom:0;width:50%;pointer-events:auto;touch-action:none;-webkit-user-select:none;user-select:none}
#paintKeys button{position:absolute;pointer-events:auto;border-radius:50%;background:var(--glass,var(--panel));border:1px solid #fff8;font-weight:650;touch-action:none;-webkit-user-select:none;user-select:none}
#paintKeys .fire{right:calc(var(--pad) + var(--safeR,0px) + 14px);bottom:calc(var(--edge,var(--pad)) + 34px);width:96px;height:96px;border:2px solid oklch(.87 .13 83/.9);font-size:1rem}
#paintKeys .fire::after{content:attr(data-balls);display:block;font-size:.8rem;color:var(--muted);font-variant-numeric:tabular-nums}
#paintKeys .refill,#paintKeys .auto{right:calc(var(--pad) + var(--safeR,0px) + 122px);width:60px;height:60px;font-size:.72rem;line-height:1.1;padding:2px}
#paintKeys .refill{bottom:calc(var(--edge,var(--pad)) + 14px)}
#paintKeys .auto{bottom:calc(var(--edge,var(--pad)) + 86px)}
#paintKeys .auto[aria-pressed=true]{background:var(--accent);color:var(--bg)}
#paintKeys button.down{background:var(--accent);color:var(--bg)}
.touchUi #paintKeys #gameTip{max-width:calc(100vw - 150px)}
.touchUi #paintKeys:has(.banner:not([hidden])) #gameTip{visibility:hidden}
`
const make=<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string)=>{const e=document.createElement(tag);e.className=cls;return e}
/** How the aim was made: the log compares them, the match treats them alike. */
type Hand='mouse'|'touch'|'pad'
export const teamTone=['#2f7df0','#ffb21e']
const autoKey='zp-paintball-auto'
/** Blots of the other side's colour for the one who is painted. */
function blots(colour:string){
  const spots=Array.from({length:11},(_,i)=>{const x=(i*37+11)%100,y=(i*53+23)%100,r=5+i*7%11;return `<circle cx="${x}" cy="${y}" r="${r}"/><ellipse cx="${x+2}" cy="${y+r}" rx="${r*.3}" ry="${r*1.1}"/>`}).join('')
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none" fill="${colour}">${spots}</svg>`)}")`
}

export function paintControls(touch:boolean,team:0|1,canvas=document.getElementById('game') as HTMLCanvasElement|null){
  const sheet=document.createElement('style'),panel=make('div',''),banner=make('div','banner'),cross=make('div','cross'),balls=make('div','balls'),goal=make('div','goal'),paint=make('div','paint')
  sheet.textContent=style
  document.head.append(sheet)
  panel.id='paintKeys'
  banner.hidden=balls.hidden=goal.hidden=true;banner.setAttribute('role','status')
  balls.style.setProperty('--team',teamTone[team]);balls.append(make('i',''),make('span',''))
  paint.style.backgroundImage=blots(teamTone[1-team]);paint.style.backgroundSize='100% 100%'
  panel.append(paint,cross,banner,balls,goal)
  const view:View={yaw:team?Math.PI:0,pitch:0}
  const scale=savedLook()
  let fire=false,mouse=false,refill=false,auto=touch&&localStorage.getItem(autoKey)!=='0',hand:Hand=touch?'touch':'mouse',until=0,hitFor=0,target=-1,near=1,painted=false
  const look=(a:number,b:number)=>{view.yaw=Math.atan2(Math.sin(view.yaw+a),Math.cos(view.yaw+a));view.pitch=clamp(view.pitch+b,-.9,.75)}
  const off=new AbortController(),on=off.signal
  let fireKey:HTMLButtonElement|undefined
  if(touch){
    const glass=make('div','glass'),at=new Map<number,[number,number]>()
    const drag=(node:HTMLElement,press?:(down:boolean)=>void)=>{
      node.addEventListener('pointerdown',e=>{e.preventDefault();node.setPointerCapture(e.pointerId);at.set(e.pointerId,[e.clientX,e.clientY]);press?.(true)},{signal:on})
      node.addEventListener('pointermove',e=>{
        const was=at.get(e.pointerId)
        if(!was)return
        const dx=e.clientX-was[0],dy=e.clientY-was[1]
        // Slow for a fine aim, quicker for a turn; slower still over a target.
        const k=.0052*scale*(1+Math.min(1,Math.hypot(dx,dy)/16)*.9)*near
        look(dx*k,-dy*k*.8)
        at.set(e.pointerId,[e.clientX,e.clientY]);hand='touch'
      },{signal:on})
      for(const end of ['pointerup','pointercancel','lostpointercapture'] as const)node.addEventListener(end,e=>{if(at.delete((e as PointerEvent).pointerId))press?.(false)},{signal:on})
    }
    drag(glass)
    fireKey=make('button','fire');fireKey.type='button';fireKey.textContent=tr('Вогонь')
    drag(fireKey,down=>{fire=down;fireKey!.classList.toggle('down',down)})
    const load=make('button','refill'),self=make('button','auto')
    load.type=self.type='button';load.textContent=tr('Кульки');load.ariaLabel=tr('Досипати кульок')
    load.addEventListener('pointerdown',e=>{e.preventDefault();refill=true},{signal:on})
    self.textContent=tr('Авто-вогонь');self.ariaLabel=tr('Стріляти самому, коли ціль у колі');self.ariaPressed=String(auto)
    self.addEventListener('pointerdown',e=>{e.preventDefault();auto=!auto;self.ariaPressed=String(auto);try{localStorage.setItem(autoKey,auto?'1':'0')}catch{/* Private mode. */}},{signal:on})
    panel.append(glass,fireKey,load,self)
  }else if(canvas){
    balls.hidden=false
    const locked=()=>document.pointerLockElement===canvas
    canvas.addEventListener('mousedown',e=>{
      if(e.button)return
      // The click that takes the mouse is not a shot.
      if(!locked()&&canvas.requestPointerLock){try{canvas.requestPointerLock()?.catch?.(()=>{mouse=true})}catch{mouse=true}}
      else mouse=true
    },{signal:on})
    addEventListener('mouseup',e=>{if(!e.button)mouse=false},{signal:on})
    document.addEventListener('mousemove',e=>{
      if(!locked()&&!mouse||document.querySelector('dialog[open]'))return
      look(e.movementX*.0026*scale,-e.movementY*.0026*scale);hand='mouse'
    },{signal:on})
  }
  addEventListener('blur',()=>{mouse=fire=false},{signal:on})
  let refillHeld=false
  return {
    panel,view,
    get hand(){return hand},
    /** What a frame asks for. `x` and `y` are the city's stick. */
    read(dt:number,x:number,y:number,keys:ReadonlySet<string>|undefined,me:{u:number,v:number},men:readonly Spot[]):Input{
      const key=(...list:string[])=>Number(list.some(k=>keys?.has(k)))
      const pad=connectedPad(typeof navigator==='undefined'?undefined:navigator),button=(i:number)=>!!pad?.buttons[i]?.pressed
      const [px,py]=radial(pad?.axes[0]??0,pad?.axes[1]??0),[lx,ly]=radial(pad?.axes[2]??0,pad?.axes[3]??0)
      const turn=key('ArrowRight')-key('ArrowLeft'),tilt=key('ArrowUp')-key('ArrowDown')
      if(lx||ly){look(lx*Math.abs(lx)*3.4*dt*scale*near,-ly*Math.abs(ly)*2.2*dt*scale*near);hand='pad'}
      if(turn||tilt)look(turn*2.1*dt,tilt*1.1*dt)
      let right=key('KeyD')-key('KeyA')+(touch?x:0)+px,up=key('KeyW')-key('KeyS')+(touch?y:0)-py
      const size=Math.hypot(right,up)
      if(size>1){right/=size;up/=size}
      const part=hand==='touch'?1:hand==='pad'?.5:0
      const aim=assist(me,team,barrel(me,view,men.filter(o=>o.team!==team&&o.state!=='out'&&o.state!=='bench')),men,part)
      target=part?aim.target:-1
      near=part&&target>=0?.55:1
      const c=Math.cos(view.yaw),s=Math.sin(view.yaw)
      const load=!!key('KeyR')||button(2),press=refill||load&&!refillHeld
      refill=false;refillHeld=load
      return {u:up*c-right*s,v:up*s+right*c,yaw:aim.yaw,pitch:clamp(aim.pitch,-1.2,1.2),
        fire:mouse||fire||!!key('Space')||button(7)||button(5)||hand==='touch'&&auto&&aim.ready,refill:press}
    },
    /** Balls left, and how far a refill is, 0 to 1. */
    load(ammo:number,part:number){
      const s=String(ammo)
      if(touch)fireKey!.dataset.balls!==s&&(fireKey!.dataset.balls=s)
      else if(balls.lastChild!.textContent!==s)balls.lastChild!.textContent=s
      cross.style.setProperty('--load',part.toFixed(2));cross.style.setProperty('--loading',part?'1':'0')
    },
    /** A mark over the place to run to: pixels, or the edge of the screen. */
    mark(at?:{x:number,y:number},text='',tone=''){
      goal.hidden=!at
      if(!at)return
      if(goal.textContent!==text)goal.textContent=text
      goal.style.setProperty('--tone',tone);goal.style.transform=`translate(${Math.round(at.x)}px,${Math.round(at.y)}px)`
    },
    say(title:string,text:string,seconds:number){
      banner.replaceChildren(Object.assign(document.createElement('b'),{textContent:title}),text)
      banner.hidden=false;until=seconds
    },
    hit(){hitFor=.22},
    paint(){painted=true;paint.classList.add('on')},
    /** Behind the own side and level, after a new start. */
    face(yaw:number){view.yaw=yaw;view.pitch=0},
    frame(dt:number,inPlay:boolean){
      if(!banner.hidden&&(until-=dt)<=0)banner.hidden=true
      hitFor=Math.max(0,hitFor-dt)
      cross.hidden=!inPlay
      cross.classList.toggle('on',target>=0);cross.classList.toggle('hit',hitFor>0)
      if(painted){painted=false;requestAnimationFrame(()=>requestAnimationFrame(()=>paint.classList.remove('on')))}
    },
    release(){mouse=fire=refill=false;banner.hidden=true;fireKey?.classList.remove('down')},
    dispose(){off.abort();sheet.remove()}
  }
}
export type PaintControls=ReturnType<typeof paintControls>
