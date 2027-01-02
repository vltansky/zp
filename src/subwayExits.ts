import type {Flight} from './underpass.ts'
import type {World} from './geography.ts'
import type {Point} from './types.ts'

// Way, segment and usable length from the street-level walkability
// sweep. The offset from the mapped centre line is inferred.
const exits=new Map<number,[number,number,number]>([
  [163458168,[677624830,6,10]],
  [1354006759,[89948272,3,11]],
  [163288110,[682631594,0,15]],
  [163288112,[689067085,0,17]]
])

// Mapped footway segments the exit walks reuse above ground. Street seats
// keep off them; a bench there stops the subway crowd at the surface.
// Every page asks, and the roads never change.
const segments=new WeakMap<World,[Point,Point][]>()
export function exitSegments(world:World){
  const known=segments.get(world)
  if(known)return known
  const list:[Point,Point][]=[]
  segments.set(world,list)
  for(const [id,index] of exits.values()){
    const road=world.city.roads.find(r=>r.id===id)
    if(!road)continue
    for(const i of id===89948272?[index,5]:[index])list.push([road.p[i],road.p[i+1]])
  }
  return list
}

export function continueOutside(world:World,f:Flight,lane:number){
  const exit=exits.get(Number(f.r.id.split('/').at(-1))),road=exit&&world.city.roads.find(r=>r.id===exit[0])
  // A stair outside the sweep has no known walk above it: turn round at its head.
  if(!exit||!road)return Array.from({length:9},(_,i)=>{
    const a=(i+1)*Math.PI/10
    return f.point(f.end+lane*Math.sin(a),lane*Math.cos(a))
  })
  const [id,index,limit]=exit
  const segment=id===89948272&&f.sign<0?5:index
  const left=f.local(...road.p[segment]),right=f.local(...road.p[segment+1])
  const [near,far]=left[0]<right[0]?[left,right]:[right,left]
  // Leave a walker's clearance beyond the turn. Reaching the next
  // segment pins the surface walker against the exit queue at the corner.
  const u=Math.min(f.end+limit,far[0]-lane-.83)
  const side=(at:number)=>near[1]+(far[1]-near[1])*(at-near[0])/(far[0]-near[0])
  // The east circus approach narrows at two mapped obstructions.
  const shoulder=id===89948272&&segment===3 ? .52 : lane
  const path:Point[]=[]
  const push=(x:number,y:number)=>path.push(f.point(x,y))
  const shift=side(f.end+1.65)
  function branch(dir:number){
    const h=f.end+1.60
    const v=lane*dir
    const points:Point[]=[]
    function bend(a:Point,b:Point,c:Point){
      for(let i=0;i<=6;i++){
        const t=i/6,r=1-t
        const axis=(j:number)=>r*r*a[j]+2*r*t*b[j]+t*t*c[j]
        points.push(f.point(axis(0),axis(1)))
      }
    }
    if(Math.abs(shift)>3){
      const outward=Math.sign(shift),turn=h-outward*v
      bend([f.end+.46,v],[turn,v],[turn,v+outward*1.12])
      bend([turn,shift+v-outward*1.12],[turn,shift+v],[h+1.45,side(h+1.45)+v])
    }else{
      bend([f.end+.46,v],[h,v],[f.end+3.1,side(f.end+3.1)+dir*shoulder])
    }
    points.push(f.point(u,side(u)+dir*shoulder))
    path.push(...(dir===1?points:points.reverse()))
  }
  branch(1)
  for(let i=1;i<10;i++){
    const angle=i*Math.PI/10
    push(u+shoulder*Math.sin(angle),side(u)+shoulder*Math.cos(angle))
  }
  branch(-1)
  return path
}
