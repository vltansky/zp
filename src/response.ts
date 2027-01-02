import type {Motorist} from './traffic.ts'

type Vehicle=Partial<Pick<Motorist,'seed'|'service'|'dash'>> & {tram?:boolean}

// Hosts already send the low 32 bits of every seed. Mix those bits, keeping
// four buckets in 256 for special vehicles: three patrols, so that one is
// often somewhere near, and one ambulance. Never repurpose transit, mission
// vehicles or the player's unseeded car. A patrol stopping the player stays one.
export const patrolModel=11
export function responseModel(c:Vehicle){
  if(c.service||c.dash&&!c.dash.patrol||c.tram||!c.seed)return 0
  const slot=Math.imul(c.seed,0x9e3779b1)>>>24
  return slot===1?12:slot>=2&&slot<=4?patrolModel:0
}

// One short call per approach. Use a smooth envelope at the ends and near
// the audible boundary. A car stopped in a queue never repeats a warning.
export function responseVolume(c:Vehicle & {x:number;z:number;speed:number},t:number,p:{x:number;z:number}){
  if(c.speed<=2||!responseModel(c))return 0
  const phase=(t+(c.seed!>>>0)%29)%29
  if(phase>3.6)return 0
  const d=Math.hypot(p.x-c.x,p.z-c.z)
  return Math.max(0,Math.min(1,phase*3,(3.6-phase)*3,(86-d)/34,(c.speed-2)/3))*.54
}
