import {inside,size,type Cell} from './geography.ts'
import type {Point} from './types.ts'

// The origin is the meeting of footways 796244890 and 796244901.
// The front lawn and parking limits are estimated from the aerial.
const angle=Math.atan2(59.35,169.01),c=Math.cos(angle),s=Math.sin(angle)
const project=([u,v]:Point):Point=>[5559.84+c*u+s*v,3243.88-s*u+c*v]
const polygon=(points:Point[])=>points.map(project)
const apron=polygon([[-2,-78],[10,-78],[11,-21],[13,2],[20,2],[20,19],[10,19],[10,25],[-2,25]])
const lawn=polygon([[1.6,-58],[7.4,-58],[7.4,-26],[1.6,-26]])
const parking=polygon([[1.9,-4],[8.6,-4],[8.6,19],[1.9,19]])
const left=Math.min(...apron.map(p=>p[0])),right=Math.max(...apron.map(p=>p[0]))
const top=Math.min(...apron.map(p=>p[1])),bottom=Math.max(...apron.map(p=>p[1]))

// The short throat reaches the avenue between the two planted corners.
// Use one contour for ground paint and vegetation clearance.
const bus:Point[]=[[5617,5042],[5608,5075],[5598,5072],[5599,5063],[5575,5056],
  [5579,5042],[5603,5048],[5606,5039]]
// Footway 1301404579 crosses the hardstand behind the recessed exit.
const platforms:Point[]=[[5639,5043],[5667,5030],[5677,5034],[5675,5090],
  [5629,5084],[5631,5076],[5625,5075],[5630,5056],[5635,5058]]
const courts=[bus,platforms].map(points=>{
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
  return {points,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)}
})
export function stationApron(x:number,z:number){
  for(const a of courts)if(x>=a.x0&&x<=a.x1&&z>=a.z0&&z<=a.z1&&inside(x,z,a.points))return true
  return x>=left&&x<=right&&z>=top&&z<=bottom&&inside(x,z,apron)&&!inside(x,z,lawn)
}

export function paintStationApron(g:CanvasRenderingContext2D,cell:Cell){
  const x=cell.i*size,z=cell.j*size
  for(const a of courts){
    if(x>a.x1+1||x+size<a.x0-1||z>a.z1+1||z+size<a.z0-1)continue
    g.save()
    g.beginPath()
    g.moveTo(...a.points[0])
    for(const q of a.points.slice(1))g.lineTo(...q)
    g.closePath()
    g.fillStyle=a.points===bus?'#0000df':'#00d01b'
    g.fill()
    g.restore()
  }
  // Both page owners paint a shared metre for texture filtering at z=3200.
  if(x>right+1||x+size<left-1||z>bottom+1||z+size<top-1)return
  const ring=(p:Point[])=>{
    g.moveTo(...p[0])
    for(const q of p.slice(1))g.lineTo(...q)
    g.closePath()
  }
  g.save()
  g.beginPath()
  ring(apron)
  ring(lawn)
  g.fillStyle='#0000df'
  g.fill('evenodd')
  g.beginPath()
  ring(lawn)
  g.strokeStyle='#00009d'
  g.lineWidth=.25
  g.stroke()
  g.beginPath()
  ring(parking)
  g.fillStyle='#003caa'
  g.fill()
  g.restore()
}
