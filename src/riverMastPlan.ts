import type {Point} from './types.ts'

// Public, historic river silhouettes. Keep the pair of triples together
// when reviewing coverage, without carrying the surrounding network into the scene.
const triples:Point[][]=[
  [[-2367.91,-452.57],[-2382.51,-413.93],[-2396.29,-377.5]],
  [[-1527.12,-142.3],[-1538.86,-106.54],[-1550.57,-70.91]]
]
export const mastHeight=74.5
export const corners=[[-1,-1],[1,-1],[1,1],[-1,1]] as const
export const mastSpread=(h:number)=>.92+3.88*(1-h/mastHeight)**1.4

export const riverMastSites=triples.map(triple=>{
  const [a,b]=triple
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])
  const u=(b[0]-a[0])/length,v=(b[1]-a[1])/length
  return triple.map(([x,z])=>{
    const point=(across:number,along:number):Point=>[x+u*across-v*along,z+v*across+u*along]
    const feet=corners.map(([s,t])=>point(s*mastSpread(0),t*mastSpread(0)))
    return {p:point(0,0),point,feet}
  })
})
