import type {Point} from './types.ts'

// Shared by map labels and address search. The 2013 boundary node facing
// Nasosna is a wayfinding point, not a surveyed gate (docs/atlas-pois.md).
export const atlasLandmarks:{id:string;name:string;p:Point;detail:string;aliases:string[]}[]=[
  {id:'w199831091',name:'Павло-Кічкаське кладовище',p:[5049.28,-4840.98],detail:'вулиця Насосна',
    aliases:['Кічкаське кладовище','Кічкаський цвинтар','Pavlo-Kichkas Cemetery']}
]
