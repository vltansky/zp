// Shared with the relay. The low two bits select the glass, the rest select
// the wheel finish. Keep the indices stable across saves and mixed builds.
export const glassTimes=[0,1800,5400,10800] as const
export const rimTimes=[0,3600,3600,7200,18000,0] as const
export const rimPaint=[0,0x191b20,0xf1eee4,0xad693b,0xefba42,0x3486ff] as const
export const tintOf=(code:number)=>code%4
export const rimOf=(code:number)=>Math.floor(code/4)
export const vipRim=(code:number)=>rimOf(code)===5
export const tuningTime=(code:number)=>Math.max(glassTimes[tintOf(code)],rimTimes[rimOf(code)])
export const validTuning=(code:unknown,seconds:number,vip=false):code is number=>
  typeof code==='number'&&Number.isInteger(code)&&code>=0&&code<rimTimes.length*4&&seconds>=tuningTime(code)&&(vip||!vipRim(code))
const milestones=[...new Set([...glassTimes,...rimTimes])].sort((a,b)=>a-b).slice(1)
export const nextTuning=(seconds:number)=>milestones.find(t=>seconds<t)
