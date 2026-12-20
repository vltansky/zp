import type {Road} from './types.ts'

// Fit to open ground in the archived aerial, retaining the source junctions.
// These are exterior routes. No evidence for tunnels through these buildings.
export function sobornyiRoute(r:Road):Road{
  const p=r.p
  if(r.id===516066865&&p.length===8&&p[1][0]===1858.91){
    // Nezalezhnoi Ukrainy 76 and 76-A share a continuous rear wall.
    return {...r,p:[p[0],[1884.6,676.6],[1869.1,695.9],[1839,671.1],
      [1835.7,672.8],[1803.4,712.5],[1804.5,718.4],...p.slice(6)]}
  }
  if(r.id===796252298&&p.length===2){
    // Around the southern return of the cafe and back to the park path.
    return {...r,p:[p[0],[4475.6,3201.6],[4487,3196.1],[4500,3186.81],p[1]]}
  }
  if(r.id===1301404579&&p.length===3){
    // The station concourse connects to the apron around its north end.
    return {...r,p:[p[0],[5611.2,5046.6],[5616,5034.1],[5643,5041.2],[5640.3,5053.6],...p.slice(1)]}
  }
  // The original OKKO lane grazes the east wall. Move the shared
  // junctions together, keeping the original approach and exit.
  if(r.id===989314746&&p.length===11)return {...r,p:[...p.slice(0,-2),[3123,2163.4],[3115.5,2174.4]]}
  if(r.id===989314745&&p.length===2)return {...r,p:[[3115.5,2174.4],[3110.2,2182.5]]}
  if(r.id===989314744&&p.length===2)return {...r,p:[[3110.2,2182.5],p[1]]}
  // End the short entrance spur at the threshold, clear of the solid wall.
  if(r.id===163288097&&p[0][0]===5597.93)return {...r,p:[[5597.47,4421.15],...p.slice(1)]}
  return r
}
