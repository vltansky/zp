import type {Point} from '../../types.ts'

export const stele={node:1072820627,p:[-465.94,-862.21] as Point,form:'industry' as const,yaw:-.682,width:2.75,depth:2.75}

// One frame for the relief, paving and collision, along the pedestrian median.
export function squarePoint(x:number,z:number):Point{
  const c=Math.cos(stele.yaw),s=Math.sin(stele.yaw)
  return [stele.p[0]+c*x+s*z,stele.p[1]-s*x+c*z]
}

export const fittings=[
  {kind:'lamp',x:3.85,z:-9.2,r:.16},
  {kind:'plate',x:4.04,z:-5.2,r:.52},
  {kind:'bed',x:5.52,z:-5.2,r:.67},
  ...Array.from({length:10},(_,i)=>({kind:'post',x:6.28,z:-8+i*1.6,r:.18})),
].flatMap(item=>[item,{...item,x:-item.x}])
