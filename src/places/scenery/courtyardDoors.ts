import type {Building,Point} from '../../types.ts'

// Access drives and roof cores identify the courtyard walls. Guard the
// original endpoints and yield to surveyed entrances when the map gains them.
// Edges run clockwise so the outward normal points towards the drive.
type Wing=readonly [start:number,sections:number|readonly number[],from:Point,to:Point]
const walls=new Map<number,readonly [vertices:number,...wings:Wing[]]>([
  // Six entrances on the nursery-facing wall of Preobrazhenskoho 19.
  [102808893,[6,[4,6,[-4524.88,2940.17],[-4425.9,3030.99]]]],
  // August 2016 street entrances, estimated from the portico and canopy.
  // Offsets are fractions along the clockwise edge. See docs/places/civic-facades.md.
  [49037905,[8,[2,[.55],[682,-301.46],[625.63,-344.07]]]],
  [167623488,[4,[1,[.8],[2819.66,1309.71],[2770.46,1370.42]]]],
  [378139146,[4,[0,5,[9306.58,-432.72],[9390.7,-346.23]]]], // avramenka-14.md
  [154159409,[4,[3,7,[-2564.71,-4816.67],[-2459.38,-4967.23]]]], // dniprovski-porohy-25.md
  // Both inside faces of the bend at Avramenka 16 (avramenka-16.md).
  [162285921,[6,
    [2,8,[9218.71,-332.18],[9105.6,-474.48]],
    [3,3,[9270.97,-373.51],[9218.71,-332.18]],
  ]],
  // Charivna 153, 153-А and 153-Б, see docs/places/charivna-153.md.
  [840166621,[4,[1,3,[8500.42,982.49],[8435.74,1025.2]]]],
  [840166620,[4,[1,4,[8579.99,928.09],[8500.42,982.49]]]],
  [840166619,[5,[1,4,[8656.01,870.08],[8576.54,923.44]]]],
])

export function courtyardDoors(b:Building):Building{
  const plan=walls.get(b.id)
  if(!plan||b.entrances?.length||b.p.length!==plan[0])return b
  const [,...wings]=plan
  const entrances:Point[]=[]
  for(const [start,sections,[x,z],[u,v]] of wings){
    const a=b.p[start],c=b.p[(start+b.p.length-1)%b.p.length]
    if(a?.[0]!==x||a[1]!==z||c?.[0]!==u||c[1]!==v)return b
    const offsets=typeof sections==='number'?Array.from({length:sections},(_,i)=>(i+.5)/sections):sections
    for(const t of offsets){
      entrances.push([x+(u-x)*t,z+(v-z)*t])
    }
  }
  return {...b,entrances}
}
