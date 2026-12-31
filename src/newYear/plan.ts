import {alongBoulevard,clockAngle} from '../boulevard.ts'
import {tree,treeHeight} from '../places/scenery/biriukPlan.ts'
import type {Point} from '../types.ts'

// Where Zaporizhzhia put its New Year trees in the winter of 2015–2016, after
// a review of that January. What is measured, estimated and left out for want
// of a source: docs/winter.md. Pure data.
type Fence='rail'|'iron'|'pickets'|'banners'|'bed'|'none'
type Toy='ball'|'star'|'candy'|'box'
export type Site={
  id:string;name:string;at:Point;h:number;r:number;seed:number
  /** A factory cone. Without it the spruce is a living one. */
  made?:true
  /** Rings of light tube on a plinth instead of needles. */
  coils?:true
  fence?:Fence
  /** Half the side of a square fence or plinth, or the radius of a round one. */
  out?:number
  yaw?:number
  toys?:{count:number;kinds:readonly Toy[];colours:readonly number[]}
  /** Strings that hang down from the top instead of winding round. */
  hang?:true
  top?:number
}
const shiny=[0xd8dde4,0xd9a21b,0xf2f4f7],bright=[0xb3121d,0xd9a21b,0x1c4fb8,0xe9edf2,0x8a3f9a]
export const sites:readonly Site[]=[
  {id:'festival',name:'Ялинка на площі Фестивальній',at:[2156,1311],h:24,r:5.6,seed:1915,out:7.6},
  {id:'fair',name:'Ялинка на площі Маяковського',at:[1400.34,519.45],h:22,r:5.5,seed:77,made:true,out:12.4},
  {id:'boulevard',name:'Світлова ялинка на бульварі Шевченка',at:alongBoulevard(0,-6.05),h:8,r:2.4,seed:3,coils:true,out:2.55,yaw:-clockAngle},
  {id:'glory',name:'Ялинка в парку Трудової слави',at:[488.5,268],h:2.3,r:.95,seed:8,fence:'rail',out:2.7,yaw:.3,hang:true,
    toys:{count:5,kinds:['ball'],colours:[0x1c4fb8,0xb3121d]},top:0xe0641c},
  {id:'circus',name:'Ялинка біля цирку',at:[1860,475],h:9,r:2.5,seed:15,made:true,fence:'rail',out:3.1,yaw:.2,
    toys:{count:44,kinds:['star','candy','box','candy'],colours:shiny},top:0xd8dde4},
  {id:'intrade',name:'Ялинка Жовтневого району',at:[4905,3548],h:6.5,r:2.2,seed:21,fence:'iron',out:2.9,
    toys:{count:60,kinds:['candy','ball','box','candy'],colours:bright}},
  {id:'borodynskyi',name:'Ялинка Ленінського району на Бородинському',at:[-3407,-4405],h:8,r:2.4,seed:12,made:true,fence:'pickets',out:3,
    toys:{count:34,kinds:['candy','ball','box'],colours:bright}},
  {id:'kichkas',name:'Ялинка Заводського району на Павло-Кічкасі',at:[2923,-4909],h:4.4,r:1.9,seed:18,fence:'bed',out:3.4,
    toys:{count:12,kinds:['candy','ball'],colours:[0xb3121d,0xc9a2b4]}},
  {id:'shevchenkivskyi',name:'Ялинка Шевченківського району',at:[6472,3428],h:7,r:2.3,seed:26,
    toys:{count:30,kinds:['ball','candy'],colours:bright}},
  {id:'citymall',name:'Ялинка біля «Сіті Молу»',at:[3497,3447],h:11,r:2.5,seed:31,made:true,
    toys:{count:110,kinds:['ball'],colours:[0xb3121d,0xd9a21b]}},
  {id:'amstor',name:'Ялинка біля «Амстора»',at:[972,1545],h:11,r:2.5,seed:36,made:true,fence:'banners',out:3.4,
    toys:{count:110,kinds:['ball'],colours:[0xb3121d,0xd9a21b]}},
  {id:'biriuk',name:'Ялинка у сквері імені Олександра Бірюка',at:tree,h:treeHeight,r:2.15,seed:356,
    toys:{count:18,kinds:['ball'],colours:[0xb3121d,0xd9a21b,0xd8dde4]}}
]

/** Invented, as any yard may have one. */
export const snowmen:readonly {name:string;at:Point;yaw:number;seed:number}[]=[{name:'Сніговик у дворі на Правди',at:[30,-182],yaw:.6,seed:8}]
