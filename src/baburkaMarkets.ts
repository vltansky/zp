import type {Bazaar} from './bazaarGrounds.ts'

// OSM w98977350, 2013 market name and imported footprint. Food rows are
// attested, but the positions of each stand and the arch are not. Keep
// two short banks along the avenue and leave the rest for a later survey.
export const baburkaMarkets:Bazaar[]=[
  {id:'yuvileinyi',osm:'w98977350',name:'Ювілейний',signed:false,limit:56,
    ground:[[-4580.92,3609.86],[-4513.1,3530.97],[-4490.24,3553.39],[-4478.19,3540.97],[-4413.19,3603.86],[-4508.29,3673.54]],
    axis:Math.atan2(-78.89,67.82),rowOrigins:[[-4540,3583],[-4505,3557]],
    styles:[['shed',1]],trades:[['produce',4],['fruit',3],['dairy',1]]},
  // Khortytskyi: keep the avenue end and the inner rows distinct.
  // Leave the gate unplaced. A move was proposed in April 2015.
  {id:'khortytskyi',osm:'w99145206',name:'Хортицький',signed:false,limit:68,
    ground:[[-4989.68,3812.01],[-4956.41,3805.28],[-4958.1,3787.74],[-4942.41,3784.87],[-4911.94,3798.65],[-4864.63,3887.28],[-4965.11,3902.75]],
    axis:Math.atan2(-15.47,100.48),rowOrigins:[[-4945,3815],[-4916,3850]],
    styles:[['shed',3],['tent',1]],trades:[['produce',4],['fruit',2]]},
  // Kozatskyi's short, tapered lot lies between housing and the road.
  {id:'kozatskyi',osm:'w98944323',name:'Козацький',signed:false,limit:24,
    ground:[[-4686.33,4337.64],[-4623.65,4285],[-4610.57,4324.31],[-4682.35,4351.01]],
    axis:Math.atan2(-26.7,71.78),rowOrigins:[[-4643,4321]],
    styles:[['tent',1]],trades:[['produce',3],['fruit',2],['dairy',1]]}
]

// Four parallel trading rows at the Nikopol turn. The two courtyards
// between their blind backs are much narrower than the service lanes.
// These are original OSM edges. Each front faces the outer service lane.
export const baburkaPavilions=new Map([
  [478855951,1],[478855952,3],[478855953,3],[478855954,1]
])
export const baburkaPavilionProfiles=new Map<number,[number,number,number]>()
for(const id of baburkaPavilions.keys())baburkaPavilionProfiles.set(id,[1,3.1,0xd9d6cc])
