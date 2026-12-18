import {MathUtils,type AnimationAction} from 'three'
import {runSpeed,walkSpeed} from './stride.ts'

export type Gait='Idle'|'Walk'|'Run'
export const gaitSpeed:Record<Gait,number>={Idle:0,Walk:walkSpeed,Run:runSpeed}
export const gaitFor=(speed:number):Gait=>speed>2.65?'Run':speed>.13?'Walk':'Idle'

// Fade over roughly one step instead of snapping to the next pose. The
// leading stride plays at the rate its root covers ground, so the planted
// shoe neither skates nor drags. Both clips land the right heel at phase
// zero: the fading stride follows the same phase, or a blend of a walk
// and a run would average opposite legs into a scissor.
export function blendGait(actions:{name:Gait;action:AnimationAction}[],gait:Gait,dt:number,pace:(name:Gait)=>number){
  for(const {name,action} of actions)action.setEffectiveWeight(MathUtils.damp(action.getEffectiveWeight(),Number(name===gait),10,dt))
  const walk=actions.find(a=>a.name==='Walk')!.action,run=actions.find(a=>a.name==='Run')!.action
  const runLeads=run.getEffectiveWeight()>walk.getEffectiveWeight()
  const lead=runLeads?run:walk,follow=runLeads?walk:run
  const ratio=follow.getClip().duration/lead.getClip().duration
  lead.setEffectiveTimeScale(pace(runLeads?'Run':'Walk'))
  follow.setEffectiveTimeScale(lead.getEffectiveTimeScale()*ratio)
  follow.time=lead.time*ratio
}
