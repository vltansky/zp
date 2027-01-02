import {sprint} from '../joystick.ts'
import {tr} from '../i18n.ts'
import {modePanel,steering} from '../modes/panel.ts'
import {toward,type Input} from './rules.ts'

// Two buttons do everything. With the ball: pass and shoot (hold for strength).
// Without it: ask a team mate for it, or tackle. Up on the stick is always
// towards the goal under attack, as the camera looks.

const full=.75
export function fiveControls(touch:boolean){
  const keys=modePanel(touch,['shoot','pass']),{held}=keys,was={pass:false,shoot:false},power=document.createElement('div')
  power.className='power';power.hidden=true
  keys.panel.prepend(power)
  let charge=0
  return {
    panel:keys.panel,say:keys.say,frame:keys.frame,
    /** What a frame asks for. `ball` is who has it: me, a team mate or anyone else. */
    read(dt:number,x:number,y:number,down:ReadonlySet<string>|undefined,team:0|1,ball:'me'|'mate'|'other'):Input{
      const {right,up,size,key,button}=steering(x,y,down)
      const pass=key('KeyE','KeyK')||button(0)||held.pass,shoot=key('Space','KeyL')||button(1)||button(2)||held.shoot
      const pressed=pass&&!was.pass,released=was.shoot&&!shoot,began=shoot&&!was.shoot
      was.pass=pass;was.shoot=shoot
      if(began)charge=0
      if(shoot)charge+=dt
      const strength=Math.max(.12,Math.min(1,charge/full)),d=toward(team)
      const attack=ball==='me'
      power.hidden=!shoot||ball==='other'
      if(!power.hidden)power.style.setProperty('--v',strength.toFixed(2))
      if(touch)keys.labels(attack||ball==='mate'?tr('Удар'):tr('Відбір'),attack?tr('Пас'):tr('Дай!'))
      return {
        // Looking along the attack the right hand is at -u for team 0, +u for team 1.
        u:-right*d,v:up*d,
        sprint:key('ShiftLeft','ShiftRight')||button(7)||button(5)||touch&&size>=sprint,
        pass:pressed,tackle:began&&ball==='other',shoot:released&&ball!=='other'?strength:0
      }
    },
    release(){keys.release();was.pass=was.shoot=false;power.hidden=true},
    dispose:keys.dispose
  }
}
