import {connectedPad,radial} from '../gamepad.ts'
import {sprint} from '../joystick.ts'
import {tr} from '../i18n.ts'
import {toward,type Input} from './rules.ts'

// Two buttons do everything. With the ball: pass and shoot (hold for strength).
// Without it: ask a team mate for it, or tackle. Up on the stick is always
// towards the goal under attack, as the camera looks.

const style=`
#fiveKeys{display:contents}
#fiveKeys .banner{position:absolute;left:50%;top:24%;transform:translateX(-50%);padding:10px 22px;border-radius:12px;background:var(--panel);text-align:center;font-size:1.05rem;pointer-events:none}
#fiveKeys .banner b{display:block;font-size:1.9rem;line-height:1.1;color:var(--accent)}
#fiveKeys .banner[hidden]{display:none}
#fiveKeys .power{position:absolute;left:50%;bottom:calc(var(--pad) + 64px);width:190px;height:9px;margin-left:-95px;border-radius:5px;background:oklch(1 0 0/.2);overflow:hidden;pointer-events:none}
#fiveKeys .power::before{content:"";display:block;height:100%;background:linear-gradient(90deg,#7fd34e,#f3b62b 65%,#e2502b);transform:scaleX(var(--v,0));transform-origin:left}
/* Over the thumbs. */
.touchUi #fiveKeys .power{bottom:calc(var(--edge,var(--pad)) + 152px)}
#fiveKeys .power[hidden]{display:none}
#fiveKeys button{position:absolute;right:calc(var(--pad) + var(--safeR,0px));bottom:var(--edge,var(--pad));width:92px;height:92px;border-radius:50%;background:var(--glass,var(--panel));border:2px solid oklch(.87 .13 83/.9);font-weight:680;font-size:.95rem;touch-action:none;-webkit-user-select:none;user-select:none}
#fiveKeys .pass{right:calc(var(--pad) + var(--safeR,0px) + 92px);bottom:calc(var(--edge,var(--pad)) + 62px);width:76px;height:76px;border:1px solid #fff8}
/* Clear of the round buttons under the menu. */
.touchUi #fiveKeys #gameTip{max-width:calc(100vw - 150px)}
/* One message at a time on a narrow screen. */
.touchUi #fiveKeys:has(.banner:not([hidden])) #gameTip{visibility:hidden}
#fiveKeys button.down{background:var(--accent);color:var(--bg)}
`
const full=.75
export function fiveControls(touch:boolean){
  const sheet=document.createElement('style'),panel=document.createElement('div'),power=document.createElement('div'),banner=document.createElement('div')
  sheet.textContent=style
  document.head.append(sheet)
  panel.id='fiveKeys';power.className='power';power.hidden=true;banner.className='banner';banner.hidden=true;banner.setAttribute('role','status')
  panel.append(power,banner)
  const held={pass:false,shoot:false},was={pass:false,shoot:false}
  const buttons=touch?(['shoot','pass'] as const).map(id=>{
    const b=document.createElement('button')
    b.type='button';b.className=id
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held[id]=true;b.classList.add('down')}
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{held[id]=false;b.classList.remove('down')}
    panel.append(b)
    return b
  }):[]
  let charge=0,until=0,label=''
  return {
    panel,
    /** What a frame asks for. `ball` is who has it: me, a team mate or anyone else. */
    read(dt:number,x:number,y:number,keys:ReadonlySet<string>|undefined,team:0|1,ball:'me'|'mate'|'other'):Input{
      const key=(...list:string[])=>list.some(k=>keys?.has(k))
      const pad=connectedPad(typeof navigator==='undefined'?undefined:navigator),button=(i:number)=>!!pad?.buttons[i]?.pressed
      const [px,py]=radial(pad?.axes[0]??0,pad?.axes[1]??0)
      let right=x+px,up=y-py+Number(key('ArrowUp'))-Number(key('ArrowDown'))
      const size=Math.hypot(right,up)
      if(size>1){right/=size;up/=size}
      const pass=key('KeyE','KeyK')||button(0)||held.pass,shoot=key('Space','KeyL')||button(1)||button(2)||held.shoot
      const pressed=pass&&!was.pass,released=was.shoot&&!shoot,began=shoot&&!was.shoot
      was.pass=pass;was.shoot=shoot
      if(began)charge=0
      if(shoot)charge+=dt
      const strength=Math.max(.12,Math.min(1,charge/full)),d=toward(team)
      const attack=ball==='me'
      power.hidden=!shoot||ball==='other'
      if(!power.hidden)power.style.setProperty('--v',strength.toFixed(2))
      if(touch){
        const next=attack?tr('Пас')+'|'+tr('Удар'):ball==='mate'?tr('Дай!')+'|'+tr('Удар'):tr('Дай!')+'|'+tr('Відбір')
        if(next!==label){label=next;const [a,b]=next.split('|');buttons[1].textContent=a;buttons[0].textContent=b}
      }
      return {
        // Looking along the attack the right hand is at -u for team 0, +u for team 1.
        u:-right*d,v:up*d,
        sprint:key('ShiftLeft','ShiftRight')||button(7)||button(5)||touch&&size>=sprint,
        pass:pressed,tackle:began&&ball==='other',shoot:released&&ball!=='other'?strength:0
      }
    },
    say(title:string,text:string,seconds:number){
      banner.replaceChildren(Object.assign(document.createElement('b'),{textContent:title}),text)
      banner.hidden=false;until=seconds
    },
    frame(dt:number){if(!banner.hidden&&(until-=dt)<=0)banner.hidden=true},
    release(){held.pass=held.shoot=was.pass=was.shoot=false;power.hidden=banner.hidden=true;for(const b of buttons)b.classList.remove('down')},
    dispose(){sheet.remove()}
  }
}
