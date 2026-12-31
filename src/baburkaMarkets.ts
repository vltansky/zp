import type {Bazaar} from './bazaarGrounds.ts'

// OSM w98977350, 2013 market name and imported footprint. Food rows are
// attested, but the positions of each stand and the arch are not. Keep
// two short banks along the avenue and leave the rest for a later survey.
export const baburkaMarkets:Bazaar[]=[
  {id:'yuvileinyi',osm:'w98977350',name:'Ювілейний',signed:false,limit:56,
    ground:[[-4580.92,3609.86],[-4513.1,3530.97],[-4490.24,3553.39],[-4478.19,3540.97],[-4413.19,3603.86],[-4508.29,3673.54]],
    axis:Math.atan2(-78.89,67.82),rowOrigins:[[-4540,3583],[-4505,3557]],
    styles:[['shed',1]],trades:[['produce',4],['fruit',3],['dairy',1]]}
]
