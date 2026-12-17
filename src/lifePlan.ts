export const lifeBasin=7.35
export const lifeSquare=(x:number,z:number)=>Math.hypot(x-1400.34,z-519.45)<.5
export const carvings=Array.from({length:8},(_,i)=>{
  const a=i*Math.PI/4+.27
  return {x:Math.sin(a)*10.26,z:Math.cos(a)*10.26,a}
})
