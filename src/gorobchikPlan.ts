import type {Point} from './types.ts'

export const gorobchikCampus='w167771407'
export const gorobchikBuilding=167771404

// The open southwest yard and western approach are visible from above.
// The painted layout within that open space is estimated from ground photos.
export const gorobchikCourt:Point[]=[[1890,1203],[1901,1198],[1914,1210],[1904,1221],[1894,1215]]
export const gorobchikWalk:Point[]=[[1896.3,1165.04],[1887.5,1176.2],[1886.7,1186.8],[1890.8,1197],[1895,1205]]

// The two roof faces and footprint are distinguishable on both archived
// satellite views. The eaves and four-post support are estimates.
export const gorobchikShelter={p:[1954.8,1185.1] as Point,yaw:-.88,length:5.55,depth:4.3,eave:2.15,rise:.49}
export const gorobchikShelterApron:Point[]=[
  [1945.8,1180.1],[1952.3,1175.4],[1958.9,1177.6],[1962.9,1183.8],[1964.9,1190.2],
  [1959.1,1193.7],[1953.1,1191.1],[1950.2,1188.8],[1949.4,1184.8]
]
