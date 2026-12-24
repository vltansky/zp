import type {Point} from '../../types.ts'

// Places where a tram must pass whenever the player comes near, on the
// nearest running track. src/tramCalls.ts times the tram to the player.
export const tramCalls:{name:string;p:Point}[]=[
  // Ukraina department store: line 162943132 / 1006431811 crosses Sobornyi at its corner.
  {name:'ukraina',p:[1556,711]},
]
