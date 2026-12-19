import type {Point} from './types.ts'

export const sonechkoBuilding=469215982
export const sonechkoCampus='w469215983'
// Preserve the approach on the southeast wing. Both the physical stair
// and the facade use edge 10 and the centre of the original front.
export const sonechkoStair={edge:10,center:.5,width:2.16,landing:1.08,count:4,rise:-.4}
export const sonechkoRail=1.2
export const sonechkoCourt:Point[]=[[2372.8,1596],[2387,1588],[2398.2,1598],[2384.1,1609]]
export const sonechkoWalk:Point[]=[[2417.5,1588.8],[2418.5,1594.5],[2412.9,1601.4],[2402,1604.2],[2393,1599.7]]
// This corner pad closes the join of the two square-ended walk bands.
export const sonechkoTurn:Point[]=[[2417.56,1593.56],[2419.44,1593.56],[2419.44,1595.44],[2417.56,1595.44]]
export const sonechkoShelter:Point=[2380.15,1599.4]
