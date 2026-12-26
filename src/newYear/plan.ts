import type {Point} from '../types.ts'

// Where the New Year trees stand. The first two are documented, the rest are
// invented for the game and stand on open ground: docs/winter.md. Pure data.
export const sites=[
  {id:'festival',name:'Ялинка на площі Фестивальній',at:[2243,1229],h:24,r:5.6,seed:1915},
  {id:'fair',name:'Ялинка на площі Маяковського',at:[1443,447],h:16,r:4.1,seed:77,made:true},
  {id:'poliak',name:'Ялинка на площі Поляка',at:[116,-420],h:11,r:2.75,seed:3},
  {id:'yard',name:'Ялинка у дворі на Правди',at:[30,-182],h:5.5,r:1.375,seed:8},
  {id:'hall',name:'Ялинка біля міськради',at:[510,-150],h:10,r:2.5,seed:12},
  {id:'circus',name:'Ялинка біля цирку',at:[1860,475],h:9,r:2.25,seed:15},
  {id:'station',name:'Ялинка біля вокзалу',at:[5752,6110],h:10,r:2.5,seed:18}
] as const satisfies readonly {id:string;name:string;at:Point;h:number;r:number;seed:number;made?:true}[]
export type Site=typeof sites[number]
