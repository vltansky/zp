import type {Staircase} from './entrances.ts'

export type PassportEntry=Staircase&{hood?:boolean}

// Fractions run from the end of each OSM edge back to its start, as in
// Approach. Use the ground-floor stair axes in scans 80, 98 and 101.
export const passportEntries=new Map<number,PassportEntry[]>([
  [49046997,[
    {edge:1,center:.735,width:2.18,landing:.62,count:2,rise:0,flare:0},
    {edge:1,center:.420,width:2.34,landing:.70,count:3,rise:0,flare:0},
    {edge:2,center:.20,width:1.76,landing:.54,count:1,rise:0,flare:0,hood:true},
  ]],
  [113812710,[
    {edge:0,center:.23,width:1.57,landing:.68,count:3,rise:0,flare:0,side:-1},
    {edge:0,center:.72,width:1.66,landing:.71,count:3,rise:0,flare:0,side:1},
  ]],
  [114520204,[
    {edge:3,center:.894,width:2.15,landing:.72,count:2,rise:0,flare:0},
    {edge:3,center:.719,width:1.84,landing:.65,count:1,rise:0,flare:0},
    {edge:3,center:.529,width:1.89,landing:.67,count:1,rise:0,flare:0},
    {edge:3,center:.320,width:2.10,landing:.67,count:2,rise:0,flare:0},
    {edge:3,center:.103,width:1.87,landing:.65,count:1,rise:0,flare:0},
  ]],
])

// Соборний 208 at вул. Зелінського, two panoramas of August 2016 (#235).
// Distances along the wall start at the avenue corner.
export const kintoWall={brown:25.8,arches:[6.25,14.6],porch:[5.5,14.55],reach:1.1} as const
