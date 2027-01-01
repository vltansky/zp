import type {Point} from './types.ts'

// Shared wayfinding points for map labels and search. See docs/atlas-pois.md.
export const atlasLandmarks:{id:string;name:string;p:Point;detail:string;aliases:string[]}[]=[
  {id:'lakhtynskyi-kurhan',name:'Лахтинський курган',p:[-5051.47,4022.83],detail:'вулиця Лахтинська',
    aliases:['Курган на Лахтинській','Курган на Лахтинской','Lakhtynskyi burial mound']},
  {id:'w311086705',name:'Заводський РАЦС',p:[2898,-4257],detail:'вулиця Платона Майбороди, 25-Б',
    aliases:['Заводський ДРАЦС','Заводской ЗАГС','Zavodskyi Registry Office']},
  {id:'w199831091',name:'Павло-Кічкаське кладовище',p:[5049.28,-4840.98],detail:'вулиця Насосна',
    aliases:['Кічкаське кладовище','Кічкаський цвинтар','Pavlo-Kichkas Cemetery']}
]
