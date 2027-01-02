// The original 0..23 codes remain valid saves. Reserve three bits for the
// wheel family so adding a rim cannot reinterpret a saved body finish.
export const glassTimes=[0,1800,5400,10800] as const
export const rimTimes=[0,3600,3600,7200,18000,0,6300] as const
export const bodyTimes=[0,2700,4500,0] as const
export const rimPaint=[0,0x191b20,0xf1eee4,0xad693b,0xefba42,0x3486ff,0xc3d4e4] as const
export const tuningCode=(tint:number,rim:number,body:number)=>body*32+rim*4+tint
export const tintOf=(code:number)=>code%4
export const rimOf=(code:number)=>Math.floor(code/4)%8
export const bodyOf=(code:number)=>Math.floor(code/32)
export const vipRim=(code:number)=>rimOf(code)===5
export const vipBody=(code:number)=>bodyOf(code)===3
export const needsVip=(code:number)=>vipRim(code)||vipBody(code)
export const withoutVip=(code:number)=>tuningCode(tintOf(code),vipRim(code)?0:rimOf(code),vipBody(code)?0:bodyOf(code))
export const tuningTime=(code:number)=>Math.max(glassTimes[tintOf(code)],rimTimes[rimOf(code)],bodyTimes[bodyOf(code)])
export const validTuning=(code:unknown,seconds:number,vip=false):code is number=>
  typeof code==='number'&&Number.isInteger(code)&&code>=0&&bodyOf(code)<bodyTimes.length&&rimOf(code)<rimTimes.length&&
  seconds>=tuningTime(code)&&(vip||!needsVip(code))
// Old tabs understand only the first six rims and no body styles.
export const classicFinish=(code:number)=>tuningCode(tintOf(code),rimOf(code)<6?rimOf(code):0,0)
