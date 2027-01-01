import type {Building,Point} from '../../types.ts'

// Access drives and roof cores identify the courtyard walls. Guard the
// original endpoints and yield to surveyed entrances when the map gains them.
// Edges run clockwise so the outward normal points towards the drive.
type Wing=readonly [start:number,sections:number,from:Point,to:Point]
const walls=new Map<number,readonly Wing[]>([
  [378139146,[[0,5,[9306.58,-432.72],[9390.7,-346.23]]]], // avramenka-14.md
  [154159409,[[3,7,[-2564.71,-4816.67],[-2459.38,-4967.23]]]], // dniprovski-porohy-25.md
  // Charivna 153, 153-А and 153-Б, see docs/places/charivna-153.md.
  [840166621,[[1,3,[8500.42,982.49],[8435.74,1025.2]]]],
  [840166620,[[1,4,[8579.99,928.09],[8500.42,982.49]]]],
  [840166619,[[1,4,[8656.01,870.08],[8576.54,923.44]]]],
])

export function courtyardDoors(b:Building):Building{
  const plan=walls.get(b.id)
  if(!plan||b.entrances?.length||b.p.length!==(b.id===840166619?5:4))return b
  const entrances:Point[]=[]
  for(const [start,count,[x,z],[u,v]] of plan){
    const a=b.p[start],c=b.p[(start+b.p.length-1)%b.p.length]
    if(a?.[0]!==x||a[1]!==z||c?.[0]!==u||c[1]!==v)return b
    for(let i=0;i<count;i++){
      const t=(i+.5)/count
      entrances.push([x+(u-x)*t,z+(v-z)*t])
    }
  }
  return {...b,entrances}
}
