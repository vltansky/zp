// One multiplier per garage slot. Rain removes loose dust, leaving the
// permanent stains and oxidation baked into the older bodywork.
export const bodyDust={value:1}
export function dustLoad(load:number,metres:number,surface:string,dt:number,rain:number,wet:number){
  const loose=surface==='earth'||surface==='sand'||surface==='gravel'||surface==='compacted'
  const pickup=metres*(loose?.003:.00019)*(1-wet)
  return Math.min(2.2,Math.max(.12,load+pickup-rain*dt*.045))
}
