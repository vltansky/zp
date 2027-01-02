import type {City,Point} from '../../types.ts'

export const shellId=354872069

// August 2016 outline, clockwise from the east end. See docs/places/pisky-shell.md.
const outline:Point[]=[
  [5430.23,7384.42],[5430.26,7386.72],[5404.19,7387.1],[5404.15,7384.42],
  [5402.73,7384.42],[5402.73,7381.08],[5401.88,7381.08],[5401.88,7384.72],
  [5401.91,7387.02],[5396.53,7387.1],[5396.53,7388.86],[5380.95,7388.86],
  [5380.95,7387.32],[5375.85,7387.4],[5375.81,7384.72],[5374.39,7384.72],
  [5374.39,7381.08],[5372.44,7381.08],[5372.44,7376.23],[5374.39,7376.23],
  [5374.39,7373.06],[5375.64,7373.06],[5375.6,7370.39],[5380.95,7370.31],
  [5380.95,7367.48],[5396.53,7367.48],[5396.53,7370.09],[5401.67,7370.02],
  [5401.71,7373.06],[5401.88,7373.06],[5401.88,7375.93],[5402.73,7375.93],
  [5402.73,7372.76],[5403.99,7372.76],[5403.95,7370.09],[5430.01,7369.72],
  [5430.05,7372.76],[5430.23,7372.76],[5430.23,7375.93],[5432.17,7375.93],
  [5432.17,7380.78],[5430.23,7380.78],
].reverse() as Point[]

export function withPiskyShell(city:City):City{
  if(!city.buildings.some(b=>b.id===113194763)||city.buildings.some(b=>b.id===shellId))return city
  // No. 7 stood on the fenced lot only later. Keep the eastern shell
  // visible through that gap as in the August 2016 panoramas.
  const buildings=city.buildings.filter(b=>b.id!==499204183)
  return {...city,buildings:[...buildings,{
    id:shellId,p:outline,type:'construction',levels:8,height:24,roof:'flat',abandoned:true
  }]}
}
