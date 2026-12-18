export const lifeBasin=7.35
export const lifeSquare=(x:number,z:number)=>Math.hypot(x-1400.34,z-519.45)<.5
// The park polygon of площа Маяковського in the map slice.
const square=[[1336,514],[1490,333],[1572,398],[1414,582]]
export const onMayakovsky=(x:number,z:number)=>square.every(([u,v],i)=>{
  const [s,t]=square[(i+1)%4]
  return (s-u)*(z-v)-(t-v)*(x-u)>=0
})
export const carvings=Array.from({length:8},(_,i)=>{
  const a=i*Math.PI/4+.27
  return {x:Math.sin(a)*10.26,z:Math.cos(a)*10.26,a}
})
